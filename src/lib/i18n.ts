import type { AppLocale, DwCourseMeta } from '../types/learning';

export function detectInitialLocale(): AppLocale {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get('lang')?.toLowerCase();
    if (paramLang === 'en' || paramLang === 'en-us' || paramLang === 'en-gb') return 'en';
    if (paramLang === 'zh' || paramLang === 'zh-cn' || paramLang === 'zh-hans') return 'zh';

    const navLang = (navigator.language || '').toLowerCase();
    if (navLang.startsWith('zh')) return 'zh';
    if (navLang) return 'en';
  }
  return 'en';
}

export const WEEKDAY_LABELS: Record<AppLocale, readonly string[]> = {
  zh: ['日', '一', '二', '三', '四', '五', '六'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

export const WEEKDAY_SHORT_LABELS: Record<AppLocale, readonly string[]> = {
  zh: ['日', '一', '二', '三', '四', '五', '六'],
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
};

const COURSE_EN_MAP: Record<string, { title: string; subtitle: string }> = {
  'nicos-weg-a1': {
    title: 'Nicos Weg · A1',
    subtitle: '77-lesson beginner telenovela · DW flagship',
  },
  'nicos-weg-a2': {
    title: 'Nicos Weg · A2',
    subtitle: '77-lesson elementary continuation course',
  },
  'nicos-weg-b1': {
    title: 'Nicos Weg · B1',
    subtitle: 'Full intermediate course (German UI)',
  },
  deutschtrainer: {
    title: 'Deutschtrainer',
    subtitle: 'High-frequency everyday words & phrases',
  },
  abc: {
    title: 'ABC German Alphabet',
    subtitle: 'German alphabet & pronunciation starter',
  },
  'harry-a1': {
    title: 'Harry · A1',
    subtitle: 'Harry – gefangen in der Zeit interactive A1',
  },
  'harry-a2': {
    title: 'Harry · A2',
    subtitle: 'Harry – gefangen in der Zeit interactive A2',
  },
  'jojo-b1': {
    title: 'Jojo sucht das Glück',
    subtitle: 'Cologne student telenovela B1 course',
  },
  'ticket-berlin': {
    title: 'Ticket nach Berlin',
    subtitle: 'Travel reality show across Germany (B1)',
  },
};

export function getCourseDisplay(
  course: DwCourseMeta,
  locale: AppLocale,
): { title: string; subtitle: string } {
  if (locale === 'en') {
    const mapped = COURSE_EN_MAP[course.id];
    return {
      title: course.titleEn || mapped?.title || course.title,
      subtitle: course.subtitleEn || mapped?.subtitle || course.subtitle,
    };
  }
  return {
    title: course.title,
    subtitle: course.subtitle,
  };
}

export function getDefaultLessonTitle(locale: AppLocale): string {
  return locale === 'en'
    ? 'Hallo! (Nicos Weg A1 · Lesson 1)'
    : 'Hallo! (Nicos Weg A1 · 第 1 课)';
}

export function getDefaultHomeTitle(locale: AppLocale): string {
  return locale === 'en' ? 'DW Learn German Home' : 'DW Learn German 官网首页';
}

export const COPY = {
  zh: {
    docTitle: 'NicoDuo · DW Learn German 多邻国风德语学习',
    desktopHeader: 'NicoDuo · DW Learn German 真站多邻国套壳',
    switchWideMode: '切换大屏模式',
    switchPhoneFrame: '切换手机边框',
    languageSwitchAria: '切换界面语言',
    streakButtonTitle: '查看连胜提醒小组件',
    gemsTitle: '宝石 Gems',
    heartsTitle: '红心',
    dwSiteInitialTitle: 'DW Learn German 官网',
    quickStartFallbackTitle: 'Nicos Weg 第 1 课',
    proxyConnectError: '连接本地 DW 代理失败',
    reminderToast: (streak: number) =>
      `🔥 到点学德语啦！回 DW 真课 3 分钟守住 ${streak} 天连胜！`,
    reminderNotifTitle: (streak: number) => `🔥 别让 ${streak} 天德语连胜断掉！`,
    reminderNotifBody: (title: string) => `打开 NicoDuo 继续学习 ${title}`,
    xpIgniteToast: (xp: number) => `🔥 DW 真题打卡成功！点亮今日连胜，+${xp} XP！`,
    xpSyncToast: (xp: number) => `✨ DW 真题进度已同步！+${xp} XP`,
    freezeBoughtToast: '❄️ 已用 100 宝石兑换 1 个连胜冻结冰盾！',
    resetToast: '已重置本地学习统计与演示连胜',
    tabs: {
      learn: '闯关',
      dwsite: 'DW官网',
      widget: '小组件',
      profile: '我的',
    },
    profile: {
      subtitle: 'DW Learn German · 真站多邻国套壳版',
      heading: 'NicoDuo 学习档案',
      recentPrefix: '最近学习：',
      currentStreak: '当前连胜',
      daysUnit: (n: number) => `${n} 天`,
      longestStreak: (n: number) => `历史最高 ${n} 天`,
      totalXp: '累计经验',
      todayXp: (cur: number, goal: number) => `今日 ${cur}/${goal} XP`,
      streakFreezes: '连胜冰盾',
      countUnit: (n: number) => `${n} 个`,
      freezeDesc: '防断签自动守护',
      completedLessons: '已打卡 DW 课节',
      lessonsUnit: (n: number) => `${n} 节`,
      syncedFromLive: '实时同步自真站',
      calendarTitle: '近 7 天连胜日历',
      todayLit: '今日已点亮 🔥',
      todayPending: '今日待打卡',
      recentHistoryTitle: '最近学过的 DW 真课（点按直达）',
      openLink: '打开 →',
      resetButton: '重置本地连胜演示状态',
    },
    path: {
      streakLit: (n: number) => `今日火焰已点亮 · ${n} 天连胜`,
      streakTodo: (n: number) => `去 DW 真课打卡 · 守住 ${n} 天连胜`,
      widgetsLink: '小组件 →',
      resumePrefix: '继续：',
      fullSiteTitle: '直接打开套壳美化后的 DW Learn German 全站',
      fullSiteLabel: '全站',
      searchPlaceholder: (courseTitle: string, count: number | string) =>
        `搜索 ${courseTitle} 全部真实课节（共 ${count} 课）`,
      clearSearch: '清除',
      loadingTitle: '正在从 learngerman.dw.com 同步真实全部课程…',
      loadingDesc: (courseTitle: string) =>
        `${courseTitle} · 全部真实视频课与真题正在排布为多邻国蛇形路径`,
      errorTitle: '拉取 DW 课程目录失败',
      retryButton: '重新连接 DW 官网',
      unitTag: (unit: number, first: number, last: number) =>
        `DW REAL COURSE · UNIT ${unit} · 第 ${first}–${last} 课`,
      unitHeading: (courseTitle: string, unit: number) =>
        `${courseTitle} · 第 ${unit} 阶段`,
      tapToEnter: '点击直入真课',
      startBadge: '开始真课',
      lessonAria: (idx: number, title: string) => `进入 DW 第 ${idx} 课 ${title}`,
      lessonSubtitle: (idx: number) => `DW 真实课时 #${idx}`,
      loadMore: (shownUnits: number, totalUnits: number, totalLessons: number) =>
        `展开更多真实 DW 课程（当前显示 ${shownUnits}/${totalUnits} 个阶段，共 ${totalLessons} 课）`,
    },
    viewer: {
      modeExercise: '真题多邻国化',
      modeLesson: '真课多邻国化',
      modeSite: 'DW 官网实时套壳',
      backToPathTitle: '返回多邻国课程地图',
      backToPathAria: '返回课程地图',
      goBackTitle: '后退一页',
      goBackAria: '后退',
      toggleSkinTitle: '一键切换多邻国美化皮肤 / DW 原版样式对比',
      skinOn: '多邻国皮肤',
      skinOff: 'DW 原版',
      checkInTitle: '完成本节 DW 看课/做题后手动点亮连胜 +20 XP',
      checkInLabel: '打卡',
      refreshTitle: '刷新当前真实 DW 页面',
      refreshAria: '刷新页面',
      openExternalTitle: '在新标签页打开 DW 原始链接',
      openExternalAria: '新标签打开原站',
      loadingBanner: '正在加载 DW 真实课程并套用多邻国皮肤…',
    },
    widgetStudio: {
      heading: '连胜提醒小组件工作台',
      subheading: '实时预览手机桌面 / 锁屏小组件与多邻国式变脸催学效果',
      streakBadge: (n: number) => `${n} 天`,
      size2x2: '2×2 方形',
      size4x2: '4×2 横条',
      sizeLock: '锁屏条',
      themeSwitchTitle: (id: string) => `切换主题：${id}`,
      themeSwitchAria: (id: string) => `小组件主题 ${id}`,
      lockPreviewBadge: '锁屏小组件预览',
      homePreviewBadge: '手机主屏小组件预览',
      dailyGoalPct: (pct: number) => `${pct}% 今日目标`,
      lockStreakLabel: (n: number) => `NicoDuo · ${n} 天连胜`,
      simulatorTitle: '连胜情绪时光机（测试小组件变脸催学）',
      scenarios: {
        live: '真实状态',
        daytime: '14:20 温和',
        evening: '20:30 催学',
        critical: '23:18 急危!',
        done: '今日已打卡',
        frozen: '冰盾保护',
      },
      dailyReminderTitle: '每日定时连胜提醒',
      dailyReminderDesc: '到点未打卡将自动触发通知与小组件变色',
      toggleReminderAria: '开关每日提醒',
      reminderTimeLabel: '提醒时间',
      eveningNagLabel: '22:00 断签加急',
      on: '开',
      off: '关',
      sendTestNotif: '立即发送一条真实连胜提醒通知',
      notifUnsupported:
        '当前浏览器不支持原生 Notification API，但应用内连胜横幅仍会准时提醒。',
      notifSent: '已发送测试提醒通知！请查看系统通知栏。',
      notifDenied:
        '通知权限未开启，请在浏览器地址栏允许通知，或使用安卓 AppWidget 桌面提醒。',
      notifBodySuffix: '（NicoDuo · DW Learn German）',
      freezeTitle: (count: number) => `连胜冻结冰盾（剩余 ${count} 个）`,
      freezeDesc: '忘记打卡自动消耗 1 个冰盾，保护连胜不断',
      buyFreezeBtn: '100 宝石兑换 +1 冰盾',
      disableTodayFreeze: '取消今日冰盾',
      enableTodayFreeze: '启用今日冰盾',
      installTitle: '装到手机桌面的两种方式',
      installPwaPrefix: '1. ',
      installPwaStrong: '手机浏览器直接安装（PWA）',
      installPwaRest:
        '：用 Chrome / Safari 打开本应用，点击“添加到主屏幕”即可像原生 App 一样离线打开与接收通知。',
      installAndroidPrefix: '2. ',
      installAndroidStrong: '安卓桌面真小组件（Capacitor + Kotlin）',
      installAndroidPart1: '：仓库已内置 ',
      installAndroidPart2: ' 与 ',
      installAndroidPart3:
        ' 原生 AppWidget 源码（含 2×2 / 4×2 布局与 WorkManager 夜间催学任务），使用 Android Studio 执行 ',
      installAndroidPart4: ' 即可打包 APK。',
      installFooter:
        '数据每次打卡都会自动通过 Capacitor Bridge 同步至安卓 SharedPreferences 刷新小组件。',
    },
    apiLoadError: (status: number) => `无法加载 DW 课程目录 (HTTP ${status})`,
  },
  en: {
    docTitle: 'NicoDuo · Duolingo-Style DW Learn German',
    desktopHeader: 'NicoDuo · Live Duolingo Wrapper for DW Learn German',
    switchWideMode: 'Wide View',
    switchPhoneFrame: 'Phone Frame',
    languageSwitchAria: 'Switch interface language',
    streakButtonTitle: 'Open Streak Reminder Widgets',
    gemsTitle: 'Gems',
    heartsTitle: 'Hearts',
    dwSiteInitialTitle: 'DW Learn German Official',
    quickStartFallbackTitle: 'Nicos Weg Lesson 1',
    proxyConnectError: 'Failed to connect to local DW wrapper proxy',
    reminderToast: (streak: number) =>
      `🔥 Time for German! Spend 3 min on DW to save your ${streak}-day streak!`,
    reminderNotifTitle: (streak: number) =>
      `🔥 Don't lose your ${streak}-day German streak!`,
    reminderNotifBody: (title: string) => `Open NicoDuo and continue ${title}`,
    xpIgniteToast: (xp: number) =>
      `🔥 DW exercise complete! Daily streak lit, +${xp} XP!`,
    xpSyncToast: (xp: number) => `✨ DW exercise progress synced! +${xp} XP`,
    freezeBoughtToast: '❄️ Exchanged 100 Gems for 1 Streak Freeze shield!',
    resetToast: 'Local progress & demo streak reset',
    tabs: {
      learn: 'Learn',
      dwsite: 'DW Site',
      widget: 'Widgets',
      profile: 'Profile',
    },
    profile: {
      subtitle: 'DW Learn German · Live Duolingo Shell',
      heading: 'NicoDuo Profile',
      recentPrefix: 'Last studied: ',
      currentStreak: 'Current Streak',
      daysUnit: (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`,
      longestStreak: (n: number) => `Best: ${n} ${n === 1 ? 'day' : 'days'}`,
      totalXp: 'Total XP',
      todayXp: (cur: number, goal: number) => `Today ${cur}/${goal} XP`,
      streakFreezes: 'Streak Freezes',
      countUnit: (n: number) => `${n}`,
      freezeDesc: 'Auto-protects missed days',
      completedLessons: 'DW Lessons Done',
      lessonsUnit: (n: number) => `${n}`,
      syncedFromLive: 'Synced live from DW',
      calendarTitle: 'Last 7 Days Streak',
      todayLit: 'Lit today 🔥',
      todayPending: 'Pending today',
      recentHistoryTitle: 'Recent Live DW Lessons (Tap to open)',
      openLink: 'Open →',
      resetButton: 'Reset Local Demo Streak State',
    },
    path: {
      streakLit: (n: number) => `Flame lit today · ${n}-day streak`,
      streakTodo: (n: number) => `Practice on DW · Save your ${n}-day streak`,
      widgetsLink: 'Widgets →',
      resumePrefix: 'Continue: ',
      fullSiteTitle: 'Open the full Duolingo-skinned DW Learn German website',
      fullSiteLabel: 'Full Site',
      searchPlaceholder: (courseTitle: string, count: number | string) =>
        `Search all live lessons in ${courseTitle} (${count} lessons)`,
      clearSearch: 'Clear',
      loadingTitle: 'Syncing live courses from learngerman.dw.com…',
      loadingDesc: (courseTitle: string) =>
        `${courseTitle} · Arranging official videos & exercises into a Duolingo path`,
      errorTitle: 'Failed to load DW course catalog',
      retryButton: 'Reconnect to DW',
      unitTag: (unit: number, first: number, last: number) =>
        `DW REAL COURSE · UNIT ${unit} · LESSONS ${first}–${last}`,
      unitHeading: (courseTitle: string, unit: number) =>
        `${courseTitle} · Unit ${unit}`,
      tapToEnter: 'Open Live Lesson',
      startBadge: 'START',
      lessonAria: (idx: number, title: string) =>
        `Open DW Lesson ${idx}: ${title}`,
      lessonSubtitle: (idx: number) => `Official DW Lesson #${idx}`,
      loadMore: (shownUnits: number, totalUnits: number, totalLessons: number) =>
        `Show more live DW units (${shownUnits}/${totalUnits} units shown, ${totalLessons} lessons total)`,
    },
    viewer: {
      modeExercise: 'Duo Exercise',
      modeLesson: 'Duo Lesson',
      modeSite: 'Live DW Shell',
      backToPathTitle: 'Back to Duolingo course map',
      backToPathAria: 'Back to course map',
      goBackTitle: 'Go back one page',
      goBackAria: 'Go back',
      toggleSkinTitle: 'Toggle Duolingo skin vs. original DW website',
      skinOn: 'Duo Skin',
      skinOff: 'DW Raw',
      checkInTitle: 'Mark this DW lesson complete & light up today’s streak (+20 XP)',
      checkInLabel: 'Check In',
      refreshTitle: 'Reload current live DW page',
      refreshAria: 'Reload page',
      openExternalTitle: 'Open original DW URL in new tab',
      openExternalAria: 'Open original site in new tab',
      loadingBanner: 'Loading live DW lesson & applying Duolingo skin…',
    },
    widgetStudio: {
      heading: 'Streak Widget Studio',
      subheading:
        'Live preview of home/lock screen widgets & Duolingo-style emotional reminders',
      streakBadge: (n: number) => `${n}d`,
      size2x2: '2×2 Square',
      size4x2: '4×2 Wide',
      sizeLock: 'Lock Bar',
      themeSwitchTitle: (id: string) => `Switch theme: ${id}`,
      themeSwitchAria: (id: string) => `Widget theme ${id}`,
      lockPreviewBadge: 'Lock Screen Widget Preview',
      homePreviewBadge: 'Home Screen Widget Preview',
      dailyGoalPct: (pct: number) => `${pct}% Goal`,
      lockStreakLabel: (n: number) => `NicoDuo · ${n}-Day Streak`,
      simulatorTitle: 'Streak Mood Time Machine (Preview Widget Reactions)',
      scenarios: {
        live: 'Live State',
        daytime: '14:20 Calm',
        evening: '20:30 Nudge',
        critical: '23:18 SOS!',
        done: 'Completed',
        frozen: 'Frozen',
      },
      dailyReminderTitle: 'Daily Streak Reminder',
      dailyReminderDesc:
        'Triggers notifications & urgent widget colors if today is incomplete',
      toggleReminderAria: 'Toggle daily reminder',
      reminderTimeLabel: 'Time',
      eveningNagLabel: '22:00 SOS Alert',
      on: 'ON',
      off: 'OFF',
      sendTestNotif: 'Send a Live Test Streak Notification',
      notifUnsupported:
        'This browser does not support native Notifications, but in-app streak banners still alert on time.',
      notifSent: 'Test notification sent! Check your system notification tray.',
      notifDenied:
        'Notification permission is blocked. Enable it in browser settings or use the native Android AppWidget.',
      notifBodySuffix: ' (NicoDuo · DW Learn German)',
      freezeTitle: (count: number) => `Streak Freeze (${count} left)`,
      freezeDesc: 'Auto-consumes 1 freeze shield if you miss a full day',
      buyFreezeBtn: 'Buy +1 Freeze (100 Gems)',
      disableTodayFreeze: 'Disable Today’s Freeze',
      enableTodayFreeze: 'Test Today’s Freeze',
      installTitle: 'Two Ways to Install on Your Phone',
      installPwaPrefix: '1. ',
      installPwaStrong: 'Install directly via Browser (PWA)',
      installPwaRest:
        ': Open this app in Chrome or Safari and tap "Add to Home Screen" for an app-like experience and notifications.',
      installAndroidPrefix: '2. ',
      installAndroidStrong: 'Native Android Home Widget (Capacitor + Kotlin)',
      installAndroidPart1: ': Includes ',
      installAndroidPart2: ' and ',
      installAndroidPart3:
        ' native AppWidget sources (2×2 / 4×2 layouts + WorkManager night reminders). Run ',
      installAndroidPart4: ' and build the APK in Android Studio.',
      installFooter:
        'Every check-in automatically syncs via Capacitor Bridge to Android SharedPreferences to refresh widgets.',
    },
    apiLoadError: (status: number) =>
      `Failed to load DW course catalog (HTTP ${status})`,
  },
} as const;
