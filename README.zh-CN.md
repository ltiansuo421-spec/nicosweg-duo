# NicoDuo v2 · DW Learn German（Nicos Weg）原生多邻国风德语学习应用

[English](./README.md) | **简体中文**

NicoDuo v2 是一款面向移动端的**纯原生多邻国风格德语学习应用**，所有课程内容 100% 实时取自德国之声官方 **[DW Learn German](https://learngerman.dw.com/en/learn-german/s-9528)**（涵盖 *Nicos Weg* A1/A2/B1、*Deutschtrainer*、*ABC 德语字母*、*Harry* A1/A2、*Jojo sucht das Glück* 等全套免费课程）。

相比 v1 的网页套壳模式，**v2 完整解析了 DW 官网的真实视频（HLS + VTT 字幕）、真人 MP3 发音、官方词库与 6 大真实习题类型**，重构为极简纯粹的「单卡一屏」多邻国交互体验，并内置 **EN / 中文一键双语切换**、连胜冰盾与桌面小组件，同时提供可在 **[Releases](https://github.com/ltiansuo421-spec/nicosweg-duo/releases)** 直接下载安装的**独立安卓 APK**（手机直连 DW，无需电脑代理！）。

---

## v2.0.0 核心升级

- **纯原生单卡一屏多邻国播放器（`RealLessonPlayer`）**：
  - 视频题内嵌 DW 官方 HLS 高清流（`hls.js`）与可开关的德语 VTT 字幕。
  - 原生支持 DW 全套 6 大真实题型：**看图选择**、**单选/多选**、**填空题**（词库点选 & 键盘输入 + 德语变音符软键盘 `ä ö ü ß`）、**排序题**（字母拼词 & 对话排序）、**左右配对**、**听写题**（DW 原声 MP3 + 小乌龟慢速播放）与**跟读题**。
- **DW 官方词库自动收录（`词库` 标签页）**：每点开一课自动收录该课官方生词与释义，支持播放 DW 真人 MP3 发音与浏览器德语朗读兜底。
- **内置 `EN / 中文` 双语一键切换**：顶栏随时切换中/英文界面（首次访问自动跟随浏览器/系统语言，也支持 `?lang=zh` / `?lang=en`），并实时同步到判题提示与安卓桌面连胜小组件和推送通知。
- **独立安卓 App 工程（`android-app/`）+ 桌面连胜小组件**：
  - 内置 Kotlin 原生解析引擎（`DwNativeParser.kt`），手机直接解析 DW 官网课程、音视频与习题，**完全不需要运行电脑端代理**。
  - 内置动态变色 `4×2` / `2×2` 桌面连胜小组件（`StreakWidgetProvider.kt`）和 `WorkManager` 每小时催学提醒（`StreakReminderWorker.kt`），自动适配中/英文。

---

## 直接下载安卓 APK

前往本仓库右侧 **[GitHub Releases](https://github.com/ltiansuo421-spec/nicosweg-duo/releases)** 即可直接下载安装 **`NicoDuo.apk`**，安装后在手机桌面长按添加 **NicoDuo 连胜小组件**！

---

## 本地 Web 版快速启动

### 环境要求
- **Node.js 18+**
- **Python 3.10+**（仅依赖 Python 标准库，无需 `pip install`）

### 1. 安装前端依赖
```bash
npm install
```

### 2. 启动本地 DW 数据与媒体网关（端口 `5174`）
```bash
npm run dev:proxy
```

### 3. 启动 Vite 前端应用（端口 `5173`）
另开一个终端窗口运行：
```bash
npm run dev
```

浏览器访问 **http://127.0.0.1:5173** 即可体验（可在 URL 后附带 `?lang=zh` 或 `?lang=en`，或点击顶栏按钮随时切换语言）。

---

## 常用脚本

| 命令 | 说明 |
| :--- | :--- |
| `npm run dev` | 启动 Vite 开发服务器（`http://127.0.0.1:5173`） |
| `npm run dev:proxy` | 启动本地 Python DW 数据与媒体网关（`http://127.0.0.1:5174`） |
| `npm run build` | 执行 TypeScript 类型检查（`tsc -b`）并打包至 `dist/` |
| `npm run preview` | 预览生产构建产物（`http://127.0.0.1:4173`） |
| `npm test` | 运行 Vitest 单元测试（连胜逻辑、6 大题型判题器、双语词典） |

---

## 项目结构

```text
├── index.html                    # 应用入口与移动端视口配置
├── public/                       # PWA 清单、Service Worker 与图标
├── server/
│   └── dw_proxy.py               # 本地 DW 数据与媒体网关（视频、字幕、真题、词库）
├── src/
│   ├── App.tsx                   # 极简多邻国外壳、EN/中文 切换、课程抽屉、三标签栏
│   ├── components/
│   │   ├── RealCoursePath.tsx    # S 形蛇形闯关路径与彩色单元横幅
│   │   ├── RealLessonPlayer.tsx  # 全屏 HLS 视频 + 6 大真实题型交互播放器
│   │   ├── StreakWidgetStudio.tsx # 7 天连胜火焰、2x2/4x2 小组件预览与提醒设置
│   │   └── MascotOwl.tsx         # 5 种连胜情绪状态的 Klara 猫头鹰吉祥物
│   ├── lib/
│   │   ├── i18n.ts               # 中/英双语词典与解析兜底提示本地化
│   │   ├── dwApi.ts              # 统一数据层（自动适配 Web 代理与安卓原生 Bridge）
│   │   ├── exerciseGrader.ts     # 6 大 DW 题型确定性判题引擎
│   │   ├── streak.ts             # 连胜紧急度、冰盾保护、XP 与小组件文案逻辑
│   │   ├── storage.ts            # localStorage 持久化与安卓 SharedPreferences 同步
│   │   └── *.test.ts             # Vitest 单元测试
│   └── types/learning.ts         # 共享 TypeScript 类型定义
├── android-app/                  # 独立 Android Gradle 工程（WebViewAssetLoader + DwNativeParser.kt + 桌面小组件）
└── android-widget/               # Capacitor / 桌面小组件参考源码
```

---

## 从源码自行打包 Android APK

1. 构建最新前端静态资源：
   ```bash
   npm run build
   ```
2. 将 `dist/` 下的构建产物复制到 `android-app/app/src/main/assets/www/`。
3. 使用 **Android Studio**（JDK 17+）打开 `android-app/` 或运行 Gradle `assembleDebug` / `assembleRelease` 即可生成 APK。

---

## 免责声明

本项目为个人语言学习用途的非官方开源项目，所有德语课程视频、音频、词库与练习版权均归 **Deutsche Welle (DW Learn German)** 所有。
