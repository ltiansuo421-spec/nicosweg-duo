package com.nicoduo.learngerman

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import com.nicoduo.learngerman.widget.StreakReminderWorker
import com.nicoduo.learngerman.widget.StreakWidgetProvider
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Pure Fullscreen Duolingo Mobile App Activity (v2.0.0).
 * Serves our zero-clutter React Duolingo UI from assets/www/ via official WebViewAssetLoader,
 * and exposes NicoDuoNativeDw bridge so the phone fetches & parses 100% real DW Learn German
 * courses, videos, audio, and exercises directly with zero PC proxy needed!
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var fullscreenContainer: FrameLayout
    private var customVideoView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.dwWebView)
        fullscreenContainer = findViewById(R.id.fullscreenVideoContainer)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = true
        }

        webView.addJavascriptInterface(NativeDwBridge(this), "NicoDuoNativeDw")

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (view == null) return
                customVideoView = view
                customViewCallback = callback
                fullscreenContainer.addView(view)
                fullscreenContainer.visibility = View.VISIBLE
            }

            override fun onHideCustomView() {
                customVideoView?.let { fullscreenContainer.removeView(it) }
                customVideoView = null
                fullscreenContainer.visibility = View.GONE
                customViewCallback?.onCustomViewHidden()
                customViewCallback = null
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }
        }

        requestNotificationPermissionIfNeeded()
        StreakReminderWorker.scheduleDailyCheck(this)
        StreakWidgetProvider.refreshAllWidgets(this)

        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED
            ) {
                ActivityCompat.requestPermissions(
                    this,
                    arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                    100
                )
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (customVideoView != null) {
            webView.webChromeClient?.onHideCustomView()
        } else {
            super.onBackPressed()
        }
    }

    private class NativeDwBridge(private val context: Context) {

        @JavascriptInterface
        fun fetchCourseJson(coursePath: String): String {
            return DwNativeParser.fetchCourseJson(coursePath)
        }

        @JavascriptInterface
        fun fetchLessonJson(lessonPath: String): String {
            return DwNativeParser.fetchLessonJson(lessonPath)
        }

        @JavascriptInterface
        fun fetchVttText(subtitleUrl: String): String {
            return try {
                if (subtitleUrl.startsWith("https://static.dw.com/")) {
                    DwNativeParser.fetchTextUrl(subtitleUrl)
                } else {
                    ""
                }
            } catch (_: Exception) {
                ""
            }
        }

        @JavascriptInterface
        fun syncStreak(payloadJson: String) {
            try {
                val obj = JSONObject(payloadJson)
                val prefs = context.getSharedPreferences(
                    StreakWidgetProvider.PREFS_NAME,
                    Context.MODE_PRIVATE
                )
                val completedToday = obj.optBoolean("completedToday", false)
                val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

                val locale = obj.optString("locale", "")
                prefs.edit()
                    .putInt("streakCount", obj.optInt("streakCount", 4))
                    .putBoolean("completedToday", completedToday)
                    .putInt("dailyXp", obj.optInt("dailyXp", 0))
                    .putInt("dailyGoalXp", obj.optInt("dailyGoalXp", 30))
                    .putInt("reminderHour", obj.optInt("reminderHour", 20))
                    .putInt("reminderMinute", obj.optInt("reminderMinute", 30))
                    .putBoolean("freezeActive", obj.optBoolean("freezeActive", false))
                    .putString("lastDwPath", obj.optString("lastDwPath", "/en/hallo/l-37250531"))
                    .apply {
                        if (locale == "en" || locale == "zh") putString("locale", locale)
                        if (completedToday) putString("lastCompletedDate", today)
                    }
                    .apply()

                StreakWidgetProvider.refreshAllWidgets(context)
            } catch (_: Exception) {
            }
        }

        @JavascriptInterface
        fun sendTestNotification(streakCount: Int) {
            StreakReminderWorker.sendImmediateNotification(
                context,
                if (streakCount > 0) streakCount else 4,
                urgent = false
            )
        }
    }
}
