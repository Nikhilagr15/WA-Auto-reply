package com.waautoreply.engine

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import androidx.core.app.RemoteInput
import com.waautoreply.database.AppDatabase
import com.waautoreply.database.ReplyRecord
import java.security.MessageDigest

object ReplyManager {
    fun dispatch(
        context: Context,
        packageName: String,
        conversationId: String,
        timestamp: Long,
        text: String,
        input: RemoteInput,
        replyIntent: PendingIntent,
    ) {
        try {
            val now = System.currentTimeMillis()
            if (now - timestamp > 60_000L) return
            val dao = AppDatabase.get(context).rules()
            val rule = dao.enabledRules().firstOrNull { RuleMatcher.matches(it, text) } ?: return
            val fingerprint = MessageDigest.getInstance("SHA-256")
                .digest("$packageName\u0000$conversationId\u0000$timestamp\u0000$text".toByteArray())
                .joinToString("") { "%02x".format(it) }

            val results = Bundle().apply { putCharSequence(input.resultKey, rule.reply) }
            val intent = Intent()
            RemoteInput.addResultsToIntent(arrayOf(input), intent, results)
            RemoteInput.setResultsSource(intent, RemoteInput.SOURCE_FREE_FORM_INPUT)

            dao.pruneHistory(now - 30L * 24 * 60 * 60 * 1000)
            if (dao.claim(ReplyRecord(fingerprint, packageName, rule.id, now)) == -1L) return
            try {
                replyIntent.send(context, 0, intent)
            } catch (_: PendingIntent.CanceledException) {
                dao.release(fingerprint)
                return
            } catch (_: SecurityException) {
                dao.release(fingerprint)
                return
            }
            dao.markDispatched(fingerprint)
        } catch (_: Exception) {
            Log.w("WAAutoReply", "Could not process a notification reply")
        }
    }
}
