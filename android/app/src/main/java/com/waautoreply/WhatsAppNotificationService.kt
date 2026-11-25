package com.waautoreply

import android.app.Notification
import android.os.Build
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import com.waautoreply.database.AppDatabase
import com.waautoreply.engine.ReplyManager

class WhatsAppNotificationService : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName !in WHATSAPP_PACKAGES) return

        val notification = sbn.notification
        if (notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return

        val style = NotificationCompat.MessagingStyle
            .extractMessagingStyleFromNotification(notification) ?: return
        if (style.isGroupConversation) return

        val message = style.messages.lastOrNull() ?: return
        val sender = message.person ?: return
        val user = style.user
        if (sender.key != null && sender.key == user.key) return
        if (sender.uri != null && sender.uri == user.uri) return
        val text = message.text?.toString() ?: return

        val now = System.currentTimeMillis()
        if (message.timestamp <= 0 || now - message.timestamp > MAX_MESSAGE_AGE_MS ||
            message.timestamp > now + MAX_CLOCK_SKEW_MS
        ) return

        val action = (0 until NotificationCompat.getActionCount(notification))
            .asSequence()
            .mapNotNull { NotificationCompat.getAction(notification, it) }
            .firstOrNull { candidate ->
                candidate.semanticAction == NotificationCompat.Action.SEMANTIC_ACTION_REPLY &&
                    candidate.remoteInputs?.any { it.allowFreeFormInput } == true
            } ?: return
        val input = action.remoteInputs?.firstOrNull { it.allowFreeFormInput } ?: return
        val replyIntent = action.actionIntent ?: return
        if (replyIntent.creatorPackage != sbn.packageName) return

        val shortcutId = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            notification.shortcutId
        } else {
            null
        }
        val conversationId = shortcutId ?: sbn.key
        AppDatabase.worker.execute {
            ReplyManager.dispatch(
                applicationContext, sbn.packageName, conversationId,
                message.timestamp, text, input, replyIntent,
            )
        }
    }

    private companion object {
        val WHATSAPP_PACKAGES = setOf("com.whatsapp", "com.whatsapp.w4b")
        const val MAX_MESSAGE_AGE_MS = 60_000L
        const val MAX_CLOCK_SKEW_MS = 5_000L
    }
}
