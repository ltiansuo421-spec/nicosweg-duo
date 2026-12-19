# NicoDuo 安卓原生真站套壳 + 桌面连胜小组件集成指南

[English](./README.md) | **简体中文**

本目录提供完整的 **Android 原生 WebView 套壳（直连真实 `https://learngerman.dw.com`）** + **多邻国皮肤注入** + **桌面连胜小组件（AppWidget + WorkManager 催学提醒）** 源码，并支持中/英双语自动适配。

## 工作原理（安卓真机无需本地代理！）

1. `MainActivity.kt` 直接在原生 Android `WebView` 中加载真实 `https://learngerman.dw.com/en/learn-german/s-9528`（从桌面连胜小组件点入则直接续播上次学到的真实 DW 课节）。
2. 页面加载完成后，自动将 `server/injected/duo-skin.css` 和 `server/injected/duo-bridge.js` 注入真实网页，让 DW 真实看课页与真实做题页秒变多邻国风格。
3. 当用户在真实 DW 页面做完题点击 Check / Next 时，`duo-bridge.js` 自动调用 `window.NicoDuoAndroid.onWebEvent(...)`，实时更新 `SharedPreferences` 并触发 `StreakWidgetProvider.refreshAllWidgets()` 刷新手机桌面小组件！
4. `StreakWidgetProvider.kt` 与 `StreakReminderWorker.kt` 会优先读取应用同步的 `locale` 设置（未设置时自动跟随系统语言），动态显示中文或英文小组件文案与催学通知。

## 打包 Android APK 步骤

1. 安装 **Android Studio + JDK 17+**。
2. 新建或使用 Capacitor 生成 Android 工程（`npm run cap:sync`）后，把以下文件放入对应目录：
   - `server/injected/duo-skin.css` 与 `server/injected/duo-bridge.js` -> `android/app/src/main/assets/`
   - `android-widget/MainActivity.kt` -> `android/app/src/main/java/com/nicoduo/learngerman/`
   - `android-widget/StreakWidgetProvider.kt`、`StreakReminderWorker.kt`、`StreakWidgetBridgePlugin.kt` -> `android/app/src/main/java/com/nicoduo/learngerman/widget/`
   - `android-widget/res/layout/widget_streak_4x2.xml` -> `android/app/src/main/res/layout/`
   - `android-widget/res/xml/streak_widget_info.xml` -> `android/app/src/main/res/xml/`
3. 在 `AndroidManifest.xml` 中注册 `INTERNET` 权限、`POST_NOTIFICATIONS` 权限以及 `StreakWidgetProvider` Receiver。
4. 在 `build.gradle` 添加 `implementation("androidx.work:work-runtime-ktx:2.9.0")`，点击 **Build APK** 即可安装到手机并从桌面长按添加连胜小组件！
