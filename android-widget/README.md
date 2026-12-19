# NicoDuo Native Android Shell & Home Screen Streak Widget Guide

**English** | [简体中文](./README.zh-CN.md)

This directory contains the complete **Android native WebView wrapper** (connecting directly to `https://learngerman.dw.com`), **Duolingo skin injection**, and **Home Screen Streak Widget** (`AppWidgetProvider` + `WorkManager` daily streak reminders) with automatic English / Chinese locale support.

## How It Works (No Local Proxy Needed on Android!)

1. `MainActivity.kt` loads `https://learngerman.dw.com/en/learn-german/s-9528` directly in a native Android `WebView` (or resumes the user's last DW lesson when launched from the Home Screen Streak Widget).
2. On every page load, it automatically injects `server/injected/duo-skin.css` and `server/injected/duo-bridge.js` from `assets/` so official DW lessons and exercises look and feel like Duolingo.
3. Whenever the user completes an exercise and taps Check / Next on DW, `duo-bridge.js` calls `window.NicoDuoAndroid.onWebEvent(...)`, updating `SharedPreferences` and immediately calling `StreakWidgetProvider.refreshAllWidgets()` to refresh the home screen widget.
4. `StreakWidgetProvider.kt` and `StreakReminderWorker.kt` read the synced `locale` preference (`en` or `zh`, falling back to the device locale) to render English or Chinese widget copy and reminder notifications.

## Steps to Build the Android APK

1. Install **Android Studio** + **JDK 17+**.
2. Create or generate a Capacitor Android project (`npm run cap:sync`), then copy these files into place:
   - `server/injected/duo-skin.css` & `server/injected/duo-bridge.js` -> `android/app/src/main/assets/`
   - `android-widget/MainActivity.kt` -> `android/app/src/main/java/com/nicoduo/learngerman/`
   - `android-widget/StreakWidgetProvider.kt`, `StreakReminderWorker.kt`, `StreakWidgetBridgePlugin.kt` -> `android/app/src/main/java/com/nicoduo/learngerman/widget/`
   - `android-widget/res/layout/widget_streak_4x2.xml` -> `android/app/src/main/res/layout/`
   - `android-widget/res/xml/streak_widget_info.xml` -> `android/app/src/main/res/xml/`
3. Register `INTERNET` and `POST_NOTIFICATIONS` permissions plus the `StreakWidgetProvider` receiver in `AndroidManifest.xml`.
4. Add `implementation("androidx.work:work-runtime-ktx:2.9.0")` in `app/build.gradle`, then click **Build APK** in Android Studio and add the Streak Widget from your Android home screen!
