package com.waautoreply.ads

import android.app.Activity
import android.content.Context
import com.google.android.ump.ConsentInformation
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import com.waautoreply.BuildConfig

object AdsConsent {
    fun canRequestAds(context: Context): Boolean =
        BuildConfig.DEBUG || UserMessagingPlatform.getConsentInformation(context).canRequestAds()

    fun needsPrivacyOptions(context: Context): Boolean = !BuildConfig.DEBUG &&
        UserMessagingPlatform.getConsentInformation(context).privacyOptionsRequirementStatus ==
        ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED

    fun prepare(activity: Activity, onComplete: () -> Unit) {
        if (BuildConfig.DEBUG) {
            onComplete()
            return
        }

        val consent = UserMessagingPlatform.getConsentInformation(activity)
        consent.requestConsentInfoUpdate(
            activity,
            ConsentRequestParameters.Builder().build(),
            {
                if (activity.isFinishing || activity.isDestroyed) {
                    onComplete()
                } else {
                    UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) { onComplete() }
                }
            },
            { onComplete() },
        )
    }

    fun showPrivacyOptions(activity: Activity, onComplete: () -> Unit) {
        if (needsPrivacyOptions(activity)) {
            UserMessagingPlatform.showPrivacyOptionsForm(activity) { onComplete() }
        } else {
            onComplete()
        }
    }
}
