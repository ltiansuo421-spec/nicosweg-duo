package com.nicoduo.learngerman.widget

import android.content.Context
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Capacitor Bridge Plugin called automatically from src/lib/storage.ts
 * whenever the user completes a lesson or changes reminder settings.
 */
@CapacitorPlugin(name = "StreakWidgetBridge")
class StreakWidgetBridgePlugin : Plugin() {

    @PluginMethod
    fun updateStreakWidget(call: PluginCall) {
        val prefs = context.getSharedPreferences(
            StreakWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        prefs.edit()
            .putInt("streakCount", call.getInt("streakCount", 0) ?: 0)
            .putBoolean("completedToday", call.getBoolean("completedToday", false) ?: false)
            .putInt("dailyXp", call.getInt("dailyXp", 0) ?: 0)
            .putInt("dailyGoalXp", call.getInt("dailyGoalXp", 30) ?: 30)
            .putInt("reminderHour", call.getInt("reminderHour", 20) ?: 20)
            .putInt("reminderMinute", call.getInt("reminderMinute", 30) ?: 30)
            .putBoolean("freezeActive", call.getBoolean("freezeActive", false) ?: false)
            .putString("lastDwPath", call.getString("lastDwPath") ?: "/en/learn-german/s-9528")
            .putString("locale", call.getString("locale") ?: "en")
            .apply()

        StreakWidgetProvider.refreshAllWidgets(context)
        StreakReminderWorker.scheduleDailyCheck(context)
        call.resolve()
    }
}
