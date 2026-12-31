package com.nicoduo.learngerman.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import com.nicoduo.learngerman.MainActivity
import com.nicoduo.learngerman.R
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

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
            val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
            val lastDay = prefs.getString("lastCompletedDate", "")
            val completedToday = prefs.getBoolean("completedToday", false) && lastDay == today
            val streakCount = prefs.getInt("streakCount", 4)
            val dailyXp = if (completedToday) prefs.getInt("dailyXp", 20) else 0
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

            val (badge, headline, subline, bgRes) = when {
                completedToday -> if (isZh) WidgetVisual(
                    "🔥 今日已打卡",
                    "${streakCount} 天连胜稳稳守住！",
                    "Sehr gut! 今日已获 ${dailyXp}/${dailyGoalXp} XP",
                    R.drawable.widget_bg_green
                ) else WidgetVisual(
                    "🔥 DONE TODAY",
                    "${streakCount}-day streak secured!",
                    "Sehr gut! Today: ${dailyXp}/${dailyGoalXp} XP",
                    R.drawable.widget_bg_green
                )
                freezeActive -> if (isZh) WidgetVisual(
                    "❄️ 冰盾生效中",
                    "${streakCount} 天连胜已冰盾保护",
                    "点击学 1 节 DW 真课即可点亮真实火焰",
                    R.drawable.widget_bg_blue
                ) else WidgetVisual(
                    "❄️ STREAK FROZEN",
                    "${streakCount}-day streak protected",
                    "Tap to finish 1 DW lesson and ignite your flame",
                    R.drawable.widget_bg_blue
                )
                currentHour >= 22 -> if (isZh) WidgetVisual(
                    "🚨 距断签 < 2 小时！",
                    "快救救 ${streakCount} 天德语连胜！",
                    "Klara 在敲门了！3 分钟 Nicos Weg 紧急续命",
                    R.drawable.widget_bg_red
                ) else WidgetVisual(
                    "🚨 < 2 HOURS LEFT!",
                    "Save your ${streakCount}-day German streak!",
                    "Klara is waiting — 3 min on Nicos Weg saves it",
                    R.drawable.widget_bg_red
                )
                currentHour >= reminderHour -> if (isZh) WidgetVisual(
                    "⏰ 每日连胜提醒",
                    "别让 ${streakCount} 天连胜熄灭",
                    "点击直达 DW 真课，做完 1 题点亮火焰",
                    R.drawable.widget_bg_orange
                ) else WidgetVisual(
                    "⏰ STREAK REMINDER",
                    "Don't lose your ${streakCount}-day streak",
                    "Tap to open DW Learn German and light your flame",
                    R.drawable.widget_bg_orange
                )
                else -> if (isZh) WidgetVisual(
                    "🇩🇪 NicoDuo 德语",
                    "已连胜 ${streakCount} 天",
                    "Hallo! 点击继续学习 DW Learn German",
                    R.drawable.widget_bg_green
                ) else WidgetVisual(
                    "🇩🇪 NicoDuo German",
                    "${streakCount}-day streak",
                    "Hallo! Tap to continue DW Learn German",
                    R.drawable.widget_bg_green
                )
            }

            views.setTextViewText(R.id.widget_badge, badge)
            views.setTextViewText(R.id.widget_headline, headline)
            views.setTextViewText(R.id.widget_subline, subline)
            views.setTextViewText(R.id.widget_streak_number, streakCount.toString())
            views.setInt(R.id.widget_root, "setBackgroundResource", bgRes)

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

    private data class WidgetVisual(
        val badge: String,
        val headline: String,
        val subline: String,
        val bgRes: Int
    )
}
