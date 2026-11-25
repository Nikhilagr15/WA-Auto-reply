package com.waautoreply.engine

import com.google.re2j.Pattern
import com.waautoreply.database.ReplyRule
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

data class IncomingMessage(
    val packageName: String,
    val conversationId: String,
    val timestamp: Long,
    val text: String,
    val senderName: String?,
    val isGroup: Boolean,
    val groupName: String?,
)

object RuleMatcher {
    private val clockTime = Regex("(?:[01][0-9]|2[0-3]):[0-5][0-9]")
    private val variables = Regex("\\{\\{(sender|group|date|time)\\}\\}")

    fun validate(rule: ReplyRule) {
        require(rule.mode in setOf("exact", "contains", "regex")) { "Choose a match type." }
        require(rule.trigger.isNotBlank() && rule.trigger.length <= 500) {
            "Enter a trigger with 1 to 500 characters."
        }
        require(rule.reply.isNotBlank() && rule.reply.length <= 2000) {
            "Enter a reply with 1 to 2,000 characters."
        }
        require(rule.chatScope in setOf("direct", "group", "all")) { "Choose a chat type." }
        require((rule.senderName?.length ?: 0) <= 250 && (rule.groupName?.length ?: 0) <= 250) {
            "Sender and group names must be 250 characters or fewer."
        }
        val start = rule.startTime
        val end = rule.endTime
        require(
            (start == null && end == null) ||
                (start != null && end != null && clockTime.matches(start) &&
                    clockTime.matches(end) && start != end),
        ) { "Enter two different times in 24-hour HH:mm format, or leave both blank." }
        if (rule.mode == "regex") Pattern.compile(rule.trigger)
    }

    fun matches(rule: ReplyRule, message: IncomingMessage, receivedAt: Calendar): Boolean {
        if (rule.chatScope == "direct" && message.isGroup) return false
        if (rule.chatScope == "group" && !message.isGroup) return false
        if (rule.senderName != null && rule.senderName != message.senderName?.trim()) return false
        if (rule.groupName != null && rule.groupName != message.groupName?.trim()) return false
        if (!inWindow(rule, receivedAt)) return false

        return when (rule.mode) {
            "exact" -> message.text == rule.trigger
            "contains" -> message.text.contains(rule.trigger)
            "regex" -> Pattern.compile(rule.trigger).matcher(message.text).find()
            else -> false
        }
    }

    private fun inWindow(rule: ReplyRule, receivedAt: Calendar): Boolean {
        val start = rule.startTime ?: return true
        val end = rule.endTime ?: return false
        val time = format(receivedAt, "HH:mm")
        return if (start < end) time >= start && time < end else time >= start || time < end
    }

    fun render(rule: ReplyRule, message: IncomingMessage, receivedAt: Calendar): String {
        if (!rule.useVariables) return rule.reply
        return variables.replace(rule.reply) { match ->
            when (match.groupValues[1]) {
                "sender" -> message.senderName.orEmpty()
                "group" -> message.groupName.orEmpty().takeIf { message.isGroup }.orEmpty()
                "date" -> format(receivedAt, "yyyy-MM-dd")
                else -> format(receivedAt, "HH:mm")
            }
        }
    }

    private fun format(calendar: Calendar, pattern: String): String =
        SimpleDateFormat(pattern, Locale.ROOT).apply {
            timeZone = calendar.timeZone
        }.format(calendar.time)
}
