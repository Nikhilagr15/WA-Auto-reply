package com.waautoreply.engine

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import androidx.core.app.RemoteInput
import com.waautoreply.database.AppDatabase
import com.waautoreply.database.ReplyRecord
import com.waautoreply.telemetry.AppTelemetry
import java.security.MessageDigest
import java.util.Calendar

object ReplyManager {
    fun dispatch(
        context: Context,
        message: IncomingMessage,
        input: RemoteInput,
        replyIntent: PendingIntent,
    ) {
        try {
            val now = System.currentTimeMillis()
            if (now - message.timestamp > 60_000L) return
            val dao = AppDatabase.get(context).rules()
            val receivedAt = Calendar.getInstance().apply { timeInMillis = message.timestamp }
            val rule = dao.enabledRules().firstOrNull {
                RuleMatcher.matches(it, message, receivedAt)
            } ?: return
            val reply = RuleMatcher.render(rule, message, receivedAt)
            if (reply.isBlank()) return
            val fingerprint = MessageDigest.getInstance("SHA-256")
                .digest(listOf(message.packageName, message.conversationId, message.timestamp.toString(), message.text)
                    .joinToString("\u0000").toByteArray())
                .joinToString("") { "%02x".format(it) }

            val results = Bundle().apply { putCharSequence(input.resultKey, reply) }
            val intent = Intent()
            RemoteInput.addResultsToIntent(arrayOf(input), intent, results)
            RemoteInput.setResultsSource(intent, RemoteInput.SOURCE_FREE_FORM_INPUT)

            dao.pruneHistory(now - 30L * 24 * 60 * 60 * 1000)
            if (dao.claim(ReplyRecord(fingerprint, message.packageName, rule.id, now)) == -1L) return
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
            AppTelemetry.log(context, AppTelemetry.Event.REPLY_DISPATCHED)
        } catch (_: Exception) {
            Log.w("WAAutoReply", "Could not process a notification reply")
            AppTelemetry.replyFailure(context)
        }
    }
}
