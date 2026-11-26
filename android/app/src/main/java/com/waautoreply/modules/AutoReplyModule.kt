package com.waautoreply.modules

import android.app.Activity

import androidx.core.app.NotificationManagerCompat
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.uimanager.ViewManager
import com.waautoreply.ads.AdsConsent
import com.waautoreply.ads.adViewManagers
import com.waautoreply.database.AppDatabase
import com.waautoreply.database.ReplyRule
import com.waautoreply.database.RuleDao
import com.waautoreply.engine.RuleMatcher
import com.waautoreply.telemetry.AppTelemetry

class AutoReplyModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

    override fun getName() = "AutoReply"

    @ReactMethod
    fun dashboard(promise: Promise) = runOnDatabase(promise) { dao ->
        val rules = Arguments.createArray()
        dao.rules().forEach { rule ->
            rules.pushMap(Arguments.createMap().apply {
                putString("id", rule.id.toString())
                putString("mode", rule.mode)
                putString("trigger", rule.trigger)
                putString("reply", rule.reply)
                putBoolean("enabled", rule.enabled)
                putString("chatScope", rule.chatScope)
                putString("senderName", rule.senderName.orEmpty())
                putString("groupName", rule.groupName.orEmpty())
                putString("startTime", rule.startTime.orEmpty())
                putString("endTime", rule.endTime.orEmpty())
                putBoolean("useVariables", rule.useVariables)
            })
        }

        val history = Arguments.createArray()
        dao.history().forEach { record ->
            history.pushMap(Arguments.createMap().apply {
                putString("id", record.fingerprint)
                putString("packageName", record.packageName)
                putString("ruleId", record.ruleId.toString())
                putDouble("timestamp", record.dispatchedAt.toDouble())
            })
        }

        promise.resolve(Arguments.createMap().apply {
            putBoolean(
                "notificationAccess",
                context.packageName in NotificationManagerCompat.getEnabledListenerPackages(context),
            )
            putBoolean("telemetryAvailable", AppTelemetry.available(context))
            putArray("rules", rules)
            putArray("history", history)
        })
    }

    @ReactMethod
    fun saveRuleV3(values: ReadableMap, promise: Promise) = runOnDatabase(promise) { dao ->
        val id = values.optionalText("id")
        val chatScope = values.getString("chatScope").orEmpty()
        val rule = ReplyRule(
            id = id?.toLong() ?: 0,
            mode = values.getString("mode").orEmpty(),
            trigger = values.getString("trigger").orEmpty(),
            reply = values.getString("reply").orEmpty(),
            enabled = values.getBoolean("enabled"),
            chatScope = chatScope,
            senderName = values.optionalText("senderName"),
            groupName = if (chatScope == "group") values.optionalText("groupName") else null,
            startTime = values.optionalText("startTime"),
            endTime = values.optionalText("endTime"),
            useVariables = values.getBoolean("useVariables"),
        )
        RuleMatcher.validate(rule)
        if (id == null) {
            dao.insert(rule)
            AppTelemetry.log(context, AppTelemetry.Event.RULE_CREATED)
        } else {
            require(dao.update(rule) == 1) { "This rule no longer exists." }
            AppTelemetry.log(context, AppTelemetry.Event.RULE_EDITED)
        }
        promise.resolve(null)
    }

    @ReactMethod
    fun deleteRule(id: String, promise: Promise) = runOnDatabase(promise) { dao ->
        if (dao.delete(id.toLong()) > 0) {
            AppTelemetry.log(context, AppTelemetry.Event.RULE_DELETED)
        }
        promise.resolve(null)
    }

    @ReactMethod
    fun prepareAds(promise: Promise) = runAdConsent(promise, AdsConsent::prepare)

    @ReactMethod
    fun showAdPrivacyOptions(promise: Promise) =
        runAdConsent(promise, AdsConsent::showPrivacyOptions)

    private fun runAdConsent(
        promise: Promise,
        operation: (Activity, () -> Unit) -> Unit,
    ) {
        val activity = context.currentActivity
        if (activity == null) {
            promise.reject("ADS_ACTIVITY_UNAVAILABLE", "Open the app to manage ads.")
            return
        }
        activity.runOnUiThread {
            if (activity.isFinishing || activity.isDestroyed) {
                promise.reject("ADS_ACTIVITY_UNAVAILABLE", "Open the app to manage ads.")
                return@runOnUiThread
            }
            try {
                operation(activity) {
                    promise.resolve(Arguments.createMap().apply {
                        putBoolean("canRequestAds", AdsConsent.canRequestAds(context))
                        putBoolean("needsPrivacyOptions", AdsConsent.needsPrivacyOptions(context))
                    })
                }
            } catch (_: Exception) {
                promise.reject("ADS_CONSENT_FAILED", "Could not load ad privacy settings.")
            }
        }
    }

    private fun ReadableMap.optionalText(field: String): String? =
        getString(field)?.trim()?.takeIf { it.isNotEmpty() }

    private fun runOnDatabase(promise: Promise, operation: (RuleDao) -> Unit) {
        AppDatabase.worker.execute {
            try {
                operation(AppDatabase.get(context).rules())
            } catch (error: IllegalArgumentException) {
                promise.reject("INVALID_RULE", error.message ?: "Invalid rule.")
            } catch (_: Exception) {
                promise.reject("DATABASE_ERROR", "Could not access local reply rules.")
            }
        }
    }
}

class AutoReplyPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(AutoReplyModule(context))

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        adViewManagers()
}
