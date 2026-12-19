package com.nicoduo.learngerman.widget

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.nicoduo.learngerman.MainActivity
import java.util.Calendar
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * Background WorkManager job that refreshes the home widget and fires
 * a Duolingo-style streak reminder notification if today's lesson is incomplete.
 */
class StreakReminderWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : Worker(appContext, workerParams) {

    override fun doWork(): Result {
        val prefs = applicationContext.getSharedPreferences(
            StreakWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        val completedToday = prefs.getBoolean("completedToday", false)
        val streakCount = prefs.getInt("streakCount", 0)
        val reminderHour = prefs.getInt("reminderHour", 20)
        val savedLocale = prefs.getString("locale", null)
        val isZh = if (savedLocale != null) {
            savedLocale == "zh"
        } else {
            Locale.getDefault().language.lowercase(Locale.US).startsWith("zh")
        }
        val currentHour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)

        StreakWidgetProvider.refreshAllWidgets(applicationContext)

        if (!completedToday && currentHour >= reminderHour) {
            sendStreakNotification(streakCount, urgent = currentHour >= 22, isZh = isZh)
        }
        return Result.success()
    }

    private fun sendStreakNotification(streakCount: Int, urgent: Boolean, isZh: Boolean) {
        val channelId = "nicoduo_streak_alert"
        val manager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                if (isZh) "NicoDuo 德语连胜提醒" else "NicoDuo German Streak Reminders",
                NotificationManager.IMPORTANCE_HIGH
            )
            manager.createNotificationChannel(channel)
        }

        val intent = Intent(applicationContext, MainActivity::class.java)
        val pendingIntent = PendingIntent.getActivity(
            applicationContext,
            1001,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val title = if (isZh) {
            if (urgent) {
                "🚨 距离断签不到 2 小时！快救救 $streakCount 天连胜"
            } else {
                "🔥 别让你的 $streakCount 天德语连胜熄灭！"
            }
        } else {
            if (urgent) {
                "🚨 Less than 2 hours left! Save your $streakCount-day streak"
            } else {
                "🔥 Don't let your $streakCount-day German streak go out!"
            }
        }
        val body = if (isZh) {
            "花 3 分钟完成 1 节 DW Nicos Weg，点亮今日连胜火焰。"
        } else {
            "Spend 3 minutes on 1 DW Nicos Weg lesson to light today's flame."
        }

        val notification = NotificationCompat.Builder(applicationContext, channelId)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        manager.notify(2026, notification)
    }

    companion object {
        private const val WORK_NAME = "nicoduo_hourly_streak_check"

        fun scheduleDailyCheck(context: Context) {
            val request = PeriodicWorkRequestBuilder<StreakReminderWorker>(1, TimeUnit.HOURS).build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
            )
        }
    }
}
