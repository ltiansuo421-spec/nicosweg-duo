# NicoDuo · Duolingo-Style Shell for DW Learn German (Nicos Weg)

**English** | [简体中文](./README.zh-CN.md)

NicoDuo is a mobile-first, Duolingo-inspired learning shell built around the official **[DW Learn German](https://learngerman.dw.com/en/learn-german/s-9528)** platform (including *Nicos Weg* A1/A2/B1, *Deutschtrainer*, *Harry*, *Jojo sucht das Glück*, and *Ticket nach Berlin*).

It wraps live official DW lessons and interactive exercises in a tactile Duolingo-style interface, adds **built-in English / Chinese (`EN / 中文`) UI switching**, tracks streaks/XP/gems, and includes **Streak Reminder Widgets** for both PWA and native Android (`AppWidget` + `WorkManager`).

---

## Features

- **Real DW Courses as a Duolingo Snake Path**: Dynamically parses official DW course structures (`A1`, `A2`, `B1`) into colorful unit banners and zig-zag lesson nodes with instant lesson search.
- **Live Duolingo Skin + Instant A/B Compare**: Reverse-proxies `learngerman.dw.com` locally (`server/dw_proxy.py`) and injects `duo-skin.css` + `duo-bridge.js`, letting you toggle between **Duo Skin** and **DW Raw** on the fly without reloading videos or exercises.
- **Bilingual EN / 中文 Interface**: One-tap language switcher in the top header (`EN / 中文`), auto-detecting browser language (or overriding via `?lang=en` / `?lang=zh`), synced across the React app, injected DW progress bar, and native Android widgets.
- **Gamified Streak & XP Sync**: Completing real exercises on DW triggers live XP rewards, daily streak ignition, Streak Freeze shields, and 7-day streak calendar tracking.
- **Streak Widget Studio & Emotional Reminders**: Preview `2×2`, `4×2`, and Lock Screen widgets across 6 emotional urgency scenarios (*Calm*, *Evening Nudge*, *23:18 SOS*, *Completed*, *Frozen*), test real browser notifications, or build the native Android APK.

---

## Quick Start

### Prerequisites
- **Node.js 18+**
- **Python 3.10+** (standard library only, no `pip install` needed)

### 1. Install dependencies
```bash
npm install
```

### 2. Start the local DW wrapper proxy (port `5174`)
```bash
npm run dev:proxy
```

### 3. Start the Vite web app (port `5173`)
In a second terminal:
```bash
npm run dev
```

Open **http://127.0.0.1:5173** in your browser (add `?lang=en` or `?lang=zh` to force a language, or tap the top-bar language toggle anytime).

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on `http://127.0.0.1:5173` |
| `npm run dev:proxy` | Start local Python proxy for `learngerman.dw.com` on `http://127.0.0.1:5174` |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview production build on `http://127.0.0.1:4173` |
| `npm test` | Run Vitest unit tests |
| `npm run cap:sync` | Build web assets and sync with Capacitor Android project |

---

## Project Structure

```text
├── index.html                  # App entry & mobile viewport config
├── capacitor.config.ts         # Capacitor config for Android packaging
├── public/
│   ├── manifest.webmanifest    # PWA manifest & shortcuts
│   ├── sw.js                   # Service worker
│   └── icon.svg                # App icon
├── server/
│   ├── dw_proxy.py             # Local reverse proxy + DW Apollo course parser
│   └── injected/
│       ├── duo-skin.css        # Duolingo tactile skin injected into live DW pages
│       └── duo-bridge.js       # Bilingual progress bar & exercise-to-XP bridge
├── src/
│   ├── App.tsx                 # Main shell, stats header, EN/ZH toggle, tabs
│   ├── components/
│   │   ├── RealCoursePath.tsx  # Duolingo-style zig-zag course map
│   │   ├── LiveDwViewer.tsx    # Embedded live DW viewer with skin/locale sync
│   │   ├── StreakWidgetStudio.tsx # Home/Lock widget simulator & reminders
│   │   └── MascotOwl.tsx       # Klara die Eule SVG mascot with 5 moods
│   ├── lib/
│   │   ├── i18n.ts             # Full English / Chinese translation dictionary
│   │   ├── dwApi.ts            # Proxy API & fallback course metadata
│   │   ├── streak.ts           # Streak urgency, freeze, XP & widget copy logic
│   │   ├── storage.ts          # localStorage & Capacitor widget bridge sync
│   │   └── streak.test.ts      # Unit tests
│   └── types/learning.ts       # Shared TypeScript interfaces
└── android-widget/             # Native Android WebView + AppWidget + WorkManager
    ├── README.md               # Android integration guide (English)
    └── README.zh-CN.md         # Android integration guide (Chinese)
```

---

## Native Android App & Home Screen Widget

On Android, no local proxy is required — the native `WebView` loads `https://learngerman.dw.com` directly and injects `duo-skin.css` and `duo-bridge.js` from app assets. See **[android-widget/README.md](./android-widget/README.md)** for full APK packaging instructions.

---

## Disclaimer

This is an unofficial open-source learning wrapper for personal study. All course videos, audio, and exercises belong to **Deutsche Welle (DW Learn German)**.
