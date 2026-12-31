# NicoDuo v2 · Duolingo-Style App for DW Learn German (Nicos Weg)

**English** | [简体中文](./README.zh-CN.md)

NicoDuo v2 is a pure, mobile-first, Duolingo-style German learning app powered by 100% real official content from **[DW Learn German](https://learngerman.dw.com/en/learn-german/s-9528)** (*Nicos Weg* A1/A2/B1, *Deutschtrainer*, *ABC*, *Harry* A1/A2, and *Jojo sucht das Glück*).

Unlike a simple web wrapper, **v2 parses real DW videos, VTT subtitles, native MP3 audio, vocabulary, and every official interactive exercise type** into a crisp one-card-per-screen Duolingo player — complete with **built-in English / Chinese (`EN / 中文`) switching**, gamified streaks & hearts, and a **standalone Android APK** (downloadable from [Releases](https://github.com/ltiansuo421-spec/nicosweg-duo/releases)) that runs directly on your phone with zero PC proxy needed.

---

## What's New in v2.0.0

- **Pure One-Card-Per-Screen Duolingo Exercise Player (`RealLessonPlayer`)**:
  - Inline real DW HLS video playback (`hls.js`) with toggleable German VTT subtitles (`CC ON / OFF`).
  - Supports all 6 official DW exercise formats natively: **Image Choice**, **Text Choice** (single & multi-select), **Cloze** (word-bank & typing with German umlaut keypad), **Sorting** (word/letter merge & dialogue ordering), **Matching Pairs**, **Dictation** (native DW MP3 + slow turtle playback), and **Listen & Repeat**.
- **Auto-Collected DW Vocabulary Bank (`Vocab` Tab)**: Opening any lesson automatically saves official DW vocabulary with native audio pronunciation and Web Speech fallback.
- **Bilingual `EN / 中文` Interface**: One-tap language switch in the top header (auto-detecting browser/device language or via `?lang=en` / `?lang=zh`), synced across the Web UI, native exercise grader, and Android Home Screen Streak Widget + notifications.
- **Standalone Android App (`android-app/`) + Home Screen Streak Widget**:
  - Native Kotlin parser (`DwNativeParser.kt`) fetches and parses official DW courses, lessons, media, and exercises directly on Android — **no local PC proxy required**.
  - Dynamic `4×2` / `2×2` Home Screen AppWidget (`StreakWidgetProvider.kt`) + hourly `WorkManager` streak reminders (`StreakReminderWorker.kt`) in English & Chinese.

---

## Download Android APK

Grab the ready-to-install **`NicoDuo.apk`** directly from the **[GitHub Releases](https://github.com/ltiansuo421-spec/nicosweg-duo/releases)** page, install on Android, and add the **NicoDuo Streak Widget** to your home screen!

---

## Local Web Quick Start

### Prerequisites
- **Node.js 18+**
- **Python 3.10+** (standard library only, no `pip install` needed)

### 1. Install dependencies
```bash
npm install
```

### 2. Start the local DW data & media gateway (port `5174`)
```bash
npm run dev:proxy
```

### 3. Start the Vite web app (port `5173`)
In a second terminal:
```bash
npm run dev
```

Open **http://127.0.0.1:5173** (append `?lang=en` or `?lang=zh`, or tap the top-bar `EN / 中文` button anytime).

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on `http://127.0.0.1:5173` |
| `npm run dev:proxy` | Start local Python DW data & media gateway on `http://127.0.0.1:5174` |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview production build on `http://127.0.0.1:4173` |
| `npm test` | Run Vitest unit tests (streak logic, exercise grader, i18n) |

---

## Project Structure

```text
├── index.html                    # App entry & mobile viewport config
├── public/                       # PWA manifest, service worker & icon
├── server/
│   └── dw_proxy.py               # Local DW data & media gateway (videos, VTT, exercises, vocab)
├── src/
│   ├── App.tsx                   # Minimal Duolingo shell, EN/ZH toggle, course drawer, 3 tabs
│   ├── components/
│   │   ├── RealCoursePath.tsx    # S-curve Duolingo unit & lesson stepping stones
│   │   ├── RealLessonPlayer.tsx  # Fullscreen HLS video + 6-type native DW exercise player
│   │   ├── StreakWidgetStudio.tsx # 7-day streak strip, 2x2/4x2 widget preview & reminders
│   │   └── MascotOwl.tsx         # Klara die Eule SVG mascot with 5 streak moods
│   ├── lib/
│   │   ├── i18n.ts               # Bilingual EN / ZH dictionary & parser fallback localizer
│   │   ├── dwApi.ts              # Unified web proxy + Android native bridge data layer
│   │   ├── exerciseGrader.ts     # Deterministic grading for all 6 DW exercise types
│   │   ├── streak.ts             # Streak urgency, freeze shields, XP & widget copy
│   │   ├── storage.ts            # localStorage & Android SharedPreferences bridge sync
│   │   └── *.test.ts             # Vitest unit tests
│   └── types/learning.ts         # Shared TypeScript interfaces
├── android-app/                  # Standalone Android Gradle project (WebViewAssetLoader + DwNativeParser.kt + AppWidget)
└── android-widget/               # Reference Capacitor/Widget integration sources
```

---

## Building the Android APK from Source

1. Build the latest web assets:
   ```bash
   npm run build
   ```
2. Copy `dist/*` into `android-app/app/src/main/assets/www/`.
3. Open `android-app/` in **Android Studio** (JDK 17+) or run Gradle `assembleDebug` / `assembleRelease` to produce your APK.

---

## Disclaimer

This is an unofficial open-source project for personal language study. All official German course videos, audio, vocabulary, and exercises belong to **Deutsche Welle (DW Learn German)**.
