package com.nicoduo.learngerman

import android.annotation.SuppressLint
import android.content.Context
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import com.nicoduo.learngerman.widget.StreakReminderWorker
import com.nicoduo.learngerman.widget.StreakWidgetProvider
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Native Android WebView Shell for DW Learn German (https://learngerman.dw.com/en/learn-german/s-9528).
 * Directly loads the REAL DW website (no proxy needed on Android!), injects assets/duo-skin.css
 * and assets/duo-bridge.js on every page load so lessons & exercises feel like Duolingo, and
 * listens to real exercise completions to update the Home Screen Streak Widget in real time.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            webChromeClient = WebChromeClient()
            addJavascriptInterface(NicoDuoJsBridge(this@MainActivity), "NicoDuoAndroid")
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    super.onPageFinished(view, url)
                    if (url.startsWith("https://learngerman.dw.com")) {
                        injectDuolingoSkinAndBridge(view)
                    }
                }
            }
        }

        setContentView(webView)
        StreakReminderWorker.scheduleDailyCheck(this)

        val prefs = getSharedPreferences(StreakWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
        val lastPath = prefs.getString("lastDwPath", "/en/learn-german/s-9528") ?: "/en/learn-german/s-9528"
        val startUrl = if (intent?.getStringExtra("launch_source") == "streak_widget") {
            "https://learngerman.dw.com$lastPath"
        } else {
            "https://learngerman.dw.com/en/learn-german/s-9528"
        }
        webView.loadUrl(startUrl)
    }

    private fun injectDuolingoSkinAndBridge(view: WebView) {
        val css = assets.open("duo-skin.css").bufferedReader().use { it.readText() }
        val jsBridge = assets.open("duo-bridge.js").bufferedReader().use { it.readText() }
        val escapedCss = JSONObject.quote(css)

        val injectCssScript = """
            (function() {
              document.documentElement.classList.add('nicoduo-skin-on');
              if (!document.getElementById('nicoduo-native-skin')) {
                var style = document.createElement('style');
                style.id = 'nicoduo-native-skin';
                style.textContent = $escapedCss;
                document.head.appendChild(style);
              }
            })();
        """.trimIndent()

        view.evaluateJavascript(injectCssScript, null)
        view.evaluateJavascript(jsBridge, null)
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    private class NicoDuoJsBridge(private val context: Context) {
        @JavascriptInterface
        fun onWebEvent(payloadJson: String) {
            try {
                val obj = JSONObject(payloadJson)
                val type = obj.optString("type")
                val prefs = context.getSharedPreferences(StreakWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)

                if (type == "NICODUO_ROUTE") {
                    val path = obj.optString("path")
                    if (path.isNotBlank()) {
                        prefs.edit().putString("lastDwPath", path).apply()
                    }
                } else if (type == "NICODUO_EXERCISE_XP") {
                    val xp = obj.optInt("xp", 10)
                    val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
                    val lastDay = prefs.getString("lastCompletedDate", "")
                    val currentStreak = prefs.getInt("streakCount", 0)
                    val nextStreak = if (lastDay == today) currentStreak else currentStreak + 1
                    val nextDailyXp = (if (lastDay == today) prefs.getInt("dailyXp", 0) else 0) + xp

                    prefs.edit()
                        .putInt("streakCount", nextStreak)
                        .putBoolean("completedToday", true)
                        .putString("lastCompletedDate", today)
                        .putInt("dailyXp", nextDailyXp)
                        .apply()

                    StreakWidgetProvider.refreshAllWidgets(context)
                }
            } catch (_: Exception) {
            }
        }
    }
}
