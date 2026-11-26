package com.waautoreply.telemetry

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.analytics.FirebaseAnalytics
import com.google.firebase.crashlytics.FirebaseCrashlytics

object AppTelemetry {
    enum class Event(val value: String) {
        RULE_CREATED("rule_created"),
        RULE_EDITED("rule_edited"),
        RULE_DELETED("rule_deleted"),
        REPLY_DISPATCHED("reply_dispatched"),
    }

    fun available(context: Context): Boolean = FirebaseApp.getApps(context).isNotEmpty()

    fun initialize(context: Context) {
        try {
            if (available(context)) {
                // A previous app version may have disabled collection through the SDK.
                FirebaseAnalytics.getInstance(context).setAnalyticsCollectionEnabled(true)
            }
        } catch (_: Exception) {
            // Diagnostics must not interrupt application startup.
        }
    }

    fun log(context: Context, event: Event) {
        try {
            if (available(context)) {
                FirebaseAnalytics.getInstance(context).logEvent(event.value, null)
            }
        } catch (_: Exception) {
            // Telemetry must not interrupt rule editing or reply dispatch.
        }
    }

    fun replyFailure(context: Context) {
        try {
            if (available(context)) {
                FirebaseCrashlytics.getInstance()
                    .recordException(IllegalStateException("reply_processing_failed"))
            }
        } catch (_: Exception) {
            // Report only the fixed error code and keep reply handling independent of telemetry.
        }
    }
}
