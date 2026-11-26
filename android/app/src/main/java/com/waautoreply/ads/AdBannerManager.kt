package com.waautoreply.ads

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.FrameLayout
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManager
import com.waautoreply.R
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.MobileAds
import java.util.concurrent.CompletableFuture

class AdBannerManager : SimpleViewManager<BannerView>() {
    override fun getName() = "WAAdBanner"

    override fun createViewInstance(context: ThemedReactContext): BannerView =
        BannerView(context)

    override fun onDropViewInstance(view: BannerView) {
        view.dispose()
        super.onDropViewInstance(view)
    }
}

class BannerView(context: ThemedReactContext) : FrameLayout(context) {
    private val banner = AdView(context).apply {
        setAdSize(AdSize.BANNER)
        adUnitId = context.getString(R.string.admob_banner_unit_id)
    }
    private var disposed = false
    private var requested = false

    init {
        addView(banner, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER))
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        if (requested || disposed || !AdsConsent.canRequestAds(context)) return
        requested = true
        AdsInitialization.start(context).thenRun {
            Handler(Looper.getMainLooper()).post {
                if (!disposed && AdsConsent.canRequestAds(context)) {
                    banner.loadAd(AdRequest.Builder().build())
                }
            }
        }
    }

    // React Native owns the outer layout. Lay out SDK children when the creative changes.
    override fun requestLayout() {
        super.requestLayout()
        if (width > 0 && height > 0) {
            post {
                measure(
                    MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
                    MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY),
                )
                layout(left, top, right, bottom)
            }
        }
    }

    fun dispose() {
        disposed = true
        banner.destroy()
    }
}

private object AdsInitialization {
    private var ready: CompletableFuture<Unit>? = null

    fun start(context: Context): CompletableFuture<Unit> =
        ready ?: CompletableFuture<Unit>().also { result ->
            ready = result
            MobileAds.initialize(context.applicationContext) { result.complete(Unit) }
        }
}

fun adViewManagers(): List<ViewManager<*, *>> = listOf(AdBannerManager())
