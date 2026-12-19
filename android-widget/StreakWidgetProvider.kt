package com.nicoduo.learngerman.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.widget.RemoteViews
import com.nicoduo.learngerman.MainActivity
import com.nicoduo.learngerman.R
import java.util.Calendar
import java.util.Locale

/**
 * Native Android Home Screen AppWidget (4x2 / resizable 2x2) for NicoDuo.
 * Dynamically switches colors & urgent English/Chinese streak copy by time of day and locale.
 */
class StreakWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId)
        }
    }

    companion object {
        const val PREFS_NAME = "nicoduo_streak_widget_prefs"

        fun refreshAllWidgets(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, StreakWidgetProvider::class.java)
            val ids = manager.getAppWidgetIds(component)
            for (id in ids) {
                updateAppWidget(context, manager, id)
            }
        }

        fun updateAppWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val streakCount = prefs.getInt("streakCount", 4)
            val completedToday = prefs.getBoolean("completedToday", false)
            val dailyXp = prefs.getInt("dailyXp", 0)
            val dailyGoalXp = prefs.getInt("dailyGoalXp", 30)
            val reminderHour = prefs.getInt("reminderHour", 20)
            val freezeActive = prefs.getBoolean("freezeActive", false)
            val savedLocale = prefs.getString("locale", null)
            val isZh = if (savedLocale != null) {
                savedLocale == "zh"
            } else {
                Locale.getDefault().language.lowercase(Locale.US).startsWith("zh")
            }

            val currentHour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
            val views = RemoteViews(context.packageName, R.layout.widget_streak_4x2)

            val (badge, headline, subline, bgHex) = when {
                completedToday -> if (isZh) Quad(
                    "🔥 今日已打卡",
                    "${streakCount} 天连胜稳稳守住！",
                    "Sehr gut! 今日已获 ${dailyXp}/${dailyGoalXp} XP",
                    "#58CC02"
                ) else Quad(
                    "🔥 DONE TODAY",
                    "${streakCount}-day streak secured!",
                    "Sehr gut! Today: ${dailyXp}/${dailyGoalXp} XP",
                    "#58CC02"
                )
                freezeActive -> if (isZh) Quad(
                    "❄️ 冰盾生效中",
                    "${streakCount} 天连胜已冻结保护",
                    "花 2 分钟即可解冻并点亮真实火焰",
                    "#1CB0F6"
                ) else Quad(
                    "❄️ STREAK FROZEN",
                    "${streakCount}-day streak protected",
                    "Spend 2 min today to thaw & light your flame",
                    "#1CB0F6"
                )
                currentHour >= 22 -> if (isZh) Quad(
                    "⚠️ 距断签 < 2 小时",
                    "快救救 ${streakCount} 天德语连胜！",
                    "Klara 催你学一节 Nicos Weg，3 分钟续命",
                    "#EA2B2B"
                ) else Quad(
                    "⚠️ < 2 HOURS LEFT",
                    "Save your ${streakCount}-day German streak!",
                    "Klara is waiting — 3 min on Nicos Weg saves it",
                    "#EA2B2B"
                )
                currentHour >= reminderHour -> if (isZh) Quad(
                    "⏰ 每日连胜提醒",
                    "别让 ${streakCount} 天连胜熄灭",
                    "完成 5 题即可点亮今日火焰",
                    "#FF9600"
                ) else Quad(
                    "⏰ STREAK REMINDER",
                    "Don't lose your ${streakCount}-day streak",
                    "Finish 1 quick Nicos Weg session today",
                    "#FF9600"
                )
                else -> if (isZh) Quad(
                    "🇩🇪 NicoDuo 德语",
                    "已连胜 ${streakCount} 天",
                    "Hallo! 今天练 1 节 Nicos Weg 吧",
                    "#58CC02"
                ) else Quad(
                    "🇩🇪 NicoDuo German",
                    "${streakCount}-day streak",
                    "Hallo! Practice 1 Nicos Weg lesson today",
                    "#58CC02"
                )
            }

            views.setTextViewText(R.id.widget_badge, badge)
            views.setTextViewText(R.id.widget_headline, headline)
            views.setTextViewText(R.id.widget_subline, subline)
            views.setTextViewText(R.id.widget_streak_number, streakCount.toString())
            views.setInt(R.id.widget_root, "setBackgroundColor", Color.parseColor(bgHex))

            val launchIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("launch_source", "streak_widget")
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }

    private data class Quad(val a: String, val b: String, val c: String, val d: String)
}
