package com.waautoreply.modules

import androidx.core.app.NotificationManagerCompat
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import com.waautoreply.database.AppDatabase
import com.waautoreply.database.ReplyRule
import com.waautoreply.database.RuleDao
import com.waautoreply.engine.RuleMatcher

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
            putArray("rules", rules)
            putArray("history", history)
        })
    }

    @ReactMethod
    fun saveRule(
        id: String?, mode: String, trigger: String, reply: String, enabled: Boolean, promise: Promise,
    ) = runOnDatabase(promise) { dao ->
        val rule = ReplyRule(id?.toLong() ?: 0, mode, trigger, reply, enabled)
        RuleMatcher.validate(rule)
        if (id == null) {
            dao.insert(rule)
        } else {
            require(dao.update(rule) == 1) { "This rule no longer exists." }
        }
        promise.resolve(null)
    }

    @ReactMethod
    fun deleteRule(id: String, promise: Promise) = runOnDatabase(promise) { dao ->
        dao.delete(id.toLong())
        promise.resolve(null)
    }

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
        emptyList()
}
