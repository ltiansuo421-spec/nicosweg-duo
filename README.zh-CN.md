# NicoDuo · DW Learn German（Nicos Weg）多邻国风德语学习壳

[English](./README.md) | **简体中文**

NicoDuo 是一款面向移动端的**多邻国风格德语学习外壳**，直接围绕德国之声官方 **[DW Learn German](https://learngerman.dw.com/en/learn-german/s-9528)** 真实课程构建（涵盖 *Nicos Weg* A1/A2/B1、*Deutschtrainer*、*Harry*、*Jojo sucht das Glück*、*Ticket nach Berlin* 等全套免费课程）。

它把 DW 官网的真实视频课与互动练习实时美化为多邻国手感，**内置中/英双语一键切换（`EN / 中文`）**，支持连胜/经验值/宝石/冰盾打卡，并同时提供 **PWA 桌面安装** 与 **Android 原生桌面连胜小组件（AppWidget + WorkManager）**。

---

## 核心特性

- **真实 DW 课程蛇形闯关地图**：实时解析 DW 官网课程结构（`A1` / `A2` / `B1`），自动编排成多邻国彩色阶段横幅与蛇形节点路径，并支持全课程检索。
- **多邻国皮肤注入 + 一键原版对比**：通过本地轻量代理（`server/dw_proxy.py`）向真实 DW 页面注入 `duo-skin.css` 与 `duo-bridge.js`，支持在不刷新视频/做题状态的情况下随时切换 **多邻国皮肤 / DW 原版**。
- **内置中/英双语切换**：顶栏一键切换 `EN / 中文`，首次打开自动匹配浏览器语言（也可通过 `?lang=en` 或 `?lang=zh` 指定），并实时同步到内嵌 DW 进度条和安卓原生桌面小组件。
- **真题联动连胜与 XP 打卡**：在 DW 真题页面点击 Check / Next 时自动触发 XP 奖励、点亮当日连胜火焰、记录 7 天连胜日历，并支持连胜冻结冰盾保护。
- **连胜小组件工作台与变脸催学**：内置 `2×2`、`4×2` 与锁屏条 3 种尺寸和 6 种情绪时段模拟（温和提醒、晚间催学、23:18 急危、已打卡、冰盾保护），支持发送真实浏览器通知测试。

---

## 快速启动

### 环境要求
- **Node.js 18+**
- **Python 3.10+**（仅使用 Python 标准库，无需安装额外依赖）

### 1. 安装前端依赖
```bash
npm install
```

### 2. 启动本地 DW 实时套壳代理（端口 `5174`）
```bash
npm run dev:proxy
```

### 3. 启动 Vite 前端应用（端口 `5173`）
另开一个终端窗口运行：
```bash
npm run dev
```

浏览器打开 **http://127.0.0.1:5173** 即可使用（可在地址后加 `?lang=zh` 或 `?lang=en` 指定语言，或直接点击右上角语言按钮切换）。

---

## 常用脚本

| 命令 | 说明 |
| :--- | :--- |
| `npm run dev` | 启动 Vite 开发服务器（`http://127.0.0.1:5173`） |
| `npm run dev:proxy` | 启动本地 Python 代理服务（`http://127.0.0.1:5174`） |
| `npm run build` | 执行 TypeScript 类型检查（`tsc -b`）并打包至 `dist/` |
| `npm run preview` | 预览生产构建产物（`http://127.0.0.1:4173`） |
| `npm test` | 运行 Vitest 单元测试 |
| `npm run cap:sync` | 构建并同步至 Capacitor Android 工程 |

---

## 项目结构

```text
├── index.html                  # 应用入口与移动端视口配置
├── capacitor.config.ts         # Capacitor 安卓打包配置
├── public/
│   ├── manifest.webmanifest    # PWA 清单与快捷方式
│   ├── sw.js                   # Service Worker
│   └── icon.svg                # 应用图标
├── server/
│   ├── dw_proxy.py             # 本地反向代理 + DW Apollo 课程解析
│   └── injected/
│       ├── duo-skin.css        # 注入 DW 真站的多邻国皮肤样式
│       └── duo-bridge.js       # 双语顶部进度条与做题 XP 同步桥接脚本
├── src/
│   ├── App.tsx                 # 主框架、顶栏状态与 EN/中文 切换
│   ├── components/
│   │   ├── RealCoursePath.tsx  # 多邻国风格蛇形课程路径
│   │   ├── LiveDwViewer.tsx    # 内嵌 DW 真站视图（皮肤/语言实时同步）
│   │   ├── StreakWidgetStudio.tsx # 桌面/锁屏小组件模拟器与提醒设置
│   │   └── MascotOwl.tsx       # 5 种情绪状态的 Klara 猫头鹰吉祥物
│   ├── lib/
│   │   ├── i18n.ts             # 完整中/英双语词典
│   │   ├── dwApi.ts            # 代理接口与课程兜底元数据
│   │   ├── streak.ts           # 连胜紧急度、冰盾、XP 与小组件文案逻辑
│   │   ├── storage.ts          # localStorage 持久化与 Capacitor 桥接同步
│   │   └── streak.test.ts      # 单元测试
│   └── types/learning.ts       # 共享 TypeScript 类型定义
└── android-widget/             # 安卓原生 WebView + AppWidget + WorkManager
    ├── README.md               # 安卓集成指南（英文）
    └── README.zh-CN.md         # 安卓集成指南（中文）
```

---

## 安卓原生 App 与桌面连胜小组件

在安卓真机上**无需本地代理**：原生 `WebView` 直接加载 `https://learngerman.dw.com` 并从 `assets` 注入 `duo-skin.css` 和 `duo-bridge.js`。详细 APK 打包步骤请参阅 **[android-widget/README.zh-CN.md](./android-widget/README.zh-CN.md)**。

---

## 免责声明

本项目为个人学习用途的非官方开源外壳工具，所有德语视频、音频与练习版权归 **Deutsche Welle (DW Learn German)** 所有。
