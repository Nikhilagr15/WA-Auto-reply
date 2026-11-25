package com.waautoreply.engine

import com.google.re2j.Pattern
import com.waautoreply.database.ReplyRule

object RuleMatcher {
    fun validate(rule: ReplyRule) {
        require(rule.mode in setOf("exact", "contains", "regex")) { "Choose a match type." }
        require(rule.trigger.isNotBlank() && rule.trigger.length <= 500) {
            "Enter a trigger with 1 to 500 characters."
        }
        require(rule.reply.isNotBlank() && rule.reply.length <= 2000) {
            "Enter a reply with 1 to 2,000 characters."
        }
        if (rule.mode == "regex") Pattern.compile(rule.trigger)
    }

    fun matches(rule: ReplyRule, text: String): Boolean = when (rule.mode) {
        "exact" -> text == rule.trigger
        "contains" -> text.contains(rule.trigger)
        "regex" -> Pattern.compile(rule.trigger).matcher(text).find()
        else -> false
    }
}
