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
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

class StreakReminderWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : Worker(appContext, workerParams) {

    override fun doWork(): Result {
        val prefs = applicationContext.getSharedPreferences(
            StreakWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        val completedToday =
            prefs.getBoolean("completedToday", false) && prefs.getString("lastCompletedDate", "") == today
        val streakCount = prefs.getInt("streakCount", 4)
        val reminderHour = prefs.getInt("reminderHour", 20)
        val currentHour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)

        StreakWidgetProvider.refreshAllWidgets(applicationContext)

        if (!completedToday && currentHour >= reminderHour) {
            val notifiedTag = if (currentHour >= 22) "${today}_urgent" else "${today}_normal"
            if (prefs.getString("lastNotifiedTag", "") != notifiedTag) {
                prefs.edit().putString("lastNotifiedTag", notifiedTag).apply()
                sendImmediateNotification(applicationContext, streakCount, urgent = currentHour >= 22)
            }
        }
        return Result.success()
    }

    companion object {
        private const val WORK_NAME = "nicoduo_hourly_streak_check"
        private const val CHANNEL_ID = "nicoduo_streak_alert"

        fun scheduleDailyCheck(context: Context) {
            val request = PeriodicWorkRequestBuilder<StreakReminderWorker>(1, TimeUnit.HOURS).build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
            )
        }

        fun sendImmediateNotification(context: Context, streakCount: Int, urgent: Boolean) {
            val prefs = context.getSharedPreferences(
                StreakWidgetProvider.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val savedLocale = prefs.getString("locale", null)
            val isZh = if (savedLocale != null) {
                savedLocale == "zh"
            } else {
                Locale.getDefault().language.lowercase(Locale.US).startsWith("zh")
            }
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    if (isZh) "NicoDuo 德语连胜提醒" else "NicoDuo German Streak Reminders",
                    NotificationManager.IMPORTANCE_HIGH
                )
                manager.createNotificationChannel(channel)
            }

            val intent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("launch_source", "streak_widget")
            }
            val pendingIntent = PendingIntent.getActivity(
                context,
                1001,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val title = if (isZh) {
                if (urgent) {
                    "🚨 距离断签不到 2 小时！快救救 ${streakCount} 天连胜"
                } else {
                    "🔥 别让你的 ${streakCount} 天德语连胜熄灭！"
                }
            } else {
                if (urgent) {
                    "🚨 Less than 2 hours left! Save your ${streakCount}-day streak"
                } else {
                    "🔥 Don't let your ${streakCount}-day German streak go out!"
                }
            }
            val body = if (isZh) {
                "点击直达 DW Learn German 真课，3 分钟点亮今日连胜火焰。"
            } else {
                "Tap to open DW Learn German and light today's streak flame in 3 minutes."
            }

            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent)
                .build()

            manager.notify(2026, notification)
        }
    }
}
