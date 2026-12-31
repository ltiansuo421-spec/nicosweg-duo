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
    subtitle: '77-lesson beginner telenovela',
  },
  'nicos-weg-a2': {
    title: 'Nicos Weg · A2',
    subtitle: '77-lesson elementary course',
  },
  'nicos-weg-b1': {
    title: 'Nicos Weg · B1',
    subtitle: 'Full intermediate course',
  },
  deutschtrainer: {
    title: 'Deutschtrainer',
    subtitle: 'Everyday vocabulary trainer',
  },
  abc: {
    title: 'ABC German Alphabet',
    subtitle: 'Alphabet & pronunciation starter',
  },
  'harry-a1': {
    title: 'Harry · A1',
    subtitle: 'Interactive adventure A1',
  },
  'harry-a2': {
    title: 'Harry · A2',
    subtitle: 'Interactive adventure A2',
  },
  'jojo-b1': {
    title: 'Jojo sucht das Glück',
    subtitle: 'Cologne student telenovela B1',
  },
  'ticket-berlin': {
    title: 'Ticket nach Berlin',
    subtitle: 'Travel reality show across Germany B1',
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

const FALLBACK_PROMPT_MAP_ZH_TO_EN: Record<string, string> = {
  '配对正确内容': 'Match the pairs',
  '拼出正确德语单词': 'Spell the German word',
  '按正确顺序排列德语句子': 'Put the German dialogue in order',
  '听德语原声，写出你听到的句子': 'Listen and type the German sentence',
  '点击蓝喇叭听标准德语原声，输入听到的德语内容':
    'Tap the blue speaker to listen, then type what you hear in German.',
  '听德语并跟读': 'Listen and repeat in German',
  '点击喇叭听标准德语发音，大声跟读一遍':
    'Tap the speaker to hear native German pronunciation and repeat aloud.',
};

const FALLBACK_PROMPT_MAP_EN_TO_ZH: Record<string, string> = Object.fromEntries(
  Object.entries(FALLBACK_PROMPT_MAP_ZH_TO_EN).map(([zh, en]) => [en, zh]),
);

export function localizeParserFallbackText(
  text: string | undefined,
  locale: AppLocale,
): string {
  if (!text) return '';
  if (locale === 'en') {
    return FALLBACK_PROMPT_MAP_ZH_TO_EN[text] ?? text;
  }
  return FALLBACK_PROMPT_MAP_EN_TO_ZH[text] ?? text;
}

export const COPY = {
  zh: {
    docTitle: 'NicoDuo · DW Learn German 多邻国风德语学习',
    app: {
      switchCourseAria: '切换德语课程',
      switchLanguageAria: '切换界面语言',
      streakAria: '查看连胜与提醒小组件',
      heartsAria: '红心',
      courseLoadError: '无法加载 DW 课程目录',
      lessonLoadError: '加载本课真题失败',
      tabs: {
        learn: '学习',
        streak: '连胜',
        vocab: '词库',
      },
      vocabTitle: 'DW 课程词库',
      vocabEmpty: '点开任意关卡即可自动收录本课 DW 官方词库与真人发音',
      startFirstLesson: '开始第 1 课',
      speakAria: (word: string) => `朗读 ${word}`,
      drawerTitle: '切换 DW 官方课程',
      closeAria: '关闭',
    },
    path: {
      loadingCourse: (title: string) => `正在加载 ${title} 全部真实关卡…`,
      errorTitle: '课程连接失败',
      retry: '重试',
      unitLabel: (unit: number, courseTitle: string) => `第 ${unit} 单元 · ${courseTitle}`,
      unitSummary: (firstTitle: string, count: number) => `${firstTitle} 等 ${count} 课`,
      startBadge: '开始',
      lessonAria: (index: number, title: string) => `开始第 ${index} 课 ${title}`,
      loadMore: (count: number) => `加载更多关卡（共 ${count} 课）`,
    },
    player: {
      videoTag: '视频题',
      subtitlesOn: '字幕开',
      subtitlesOff: '字幕关',
      loadingDesc: '正在加载 DW 真实视频与本课全部原题…',
      errorTitle: '加载真题失败',
      errorFallback: '未获取到本课内容',
      back: '返回',
      retry: '重试',
      outOfHeartsTitle: '红心用完啦',
      outOfHeartsDesc: '免费恢复红心，继续完成本课真题！',
      refillHearts: '恢复 5 颗红心',
      backToMap: '先回地图',
      perfectTitle: 'Perfekt! 满分通关',
      completeTitle: 'Sehr gut! 本课完成',
      streakIgnitedDesc: (days: number) => `今日连胜火焰已点亮，达成 ${days} 天连胜！`,
      lessonFinishedDesc: (title: string) => `已完成 DW《${title}》全部真题`,
      xpLabel: '获得经验',
      accuracyLabel: '准确率',
      streakLabel: '连胜',
      daysUnit: (n: number) => `${n}天`,
      continueBtn: '继续',
      exitAria: '退出',
      playAudioAria: '播放德语原声',
      slowAudioAria: '慢速播放',
      slowAudioTitle: '慢速听',
      optionImageAlt: '选项图片',
      multiSelectHint: '可多选 · 选出所有正确答案',
      blankPlaceholder: (n: number) => `空 ${n}`,
      mergeHint: '点击下方字母按顺序拼出德语单词',
      dialogueSortHint: '按正确对话顺序点击下方卡片',
      matchImageAlt: '配对图',
      dictationHintPrefix: '关键词提示：',
      dictationPlaceholder: '输入你听到的德语句子…',
      repeatTapCta: '点击听原声并跟读',
      correctBanner: 'Sehr gut! 太棒了',
      wrongBannerPrefix: '正确答案：',
      repeatCheckBtn: '跟读完成，继续',
      checkBtn: '检查',
      gotItBtn: '知道了',
    },
    streakStudio: {
      daysStreakSuffix: '天连胜',
      completedTodayDesc: '今日火焰已点亮',
      todoTodayDesc: '完成 1 关即可守住连胜',
      widgetSectionTitle: '手机桌面连胜小组件',
      reminderTimeLabel: '每日提醒时间',
      freezeTitle: '连胜冻结冰盾',
      freezeDesc: (count: number) => `剩余 ${count} 个 · 防断签自动保护`,
      freezeActive: '已开启',
      freezeInactive: '未开启',
      testNotifyBtn: '测试连胜提醒通知',
      androidNotifSent: '已发送安卓原生连胜提醒通知，请下拉通知栏查看',
      browserNotifUnsupported: '当前浏览器不支持系统通知',
      browserNotifSent: '已发送连胜提醒通知',
      browserNotifDenied: '请在浏览器设置中允许通知权限',
    },
    api: {
      nativeCourseError: '原生拉取 DW 课程失败',
      proxyCourseError: (status: number) => `无法连接 DW 课程服务 (HTTP ${status})`,
      nativeLessonError: '原生解析本课真题失败',
      proxyLessonError: (status: number) => `无法加载本课真实习题 (HTTP ${status})`,
    },
    grader: {
      imageOption: (n: number) => `正确图片 #${n}`,
      allMatched: '全部配对完成',
    },
  },
  en: {
    docTitle: 'NicoDuo · Duolingo-Style DW Learn German',
    app: {
      switchCourseAria: 'Switch German course',
      switchLanguageAria: 'Switch interface language',
      streakAria: 'Open streak & reminder widgets',
      heartsAria: 'Hearts',
      courseLoadError: 'Failed to load DW course catalog',
      lessonLoadError: 'Failed to load lesson exercises',
      tabs: {
        learn: 'Learn',
        streak: 'Streak',
        vocab: 'Vocab',
      },
      vocabTitle: 'DW Lesson Vocabulary',
      vocabEmpty:
        'Open any lesson to automatically collect official DW vocabulary with native audio.',
      startFirstLesson: 'Start Lesson 1',
      speakAria: (word: string) => `Pronounce ${word}`,
      drawerTitle: 'Switch Official DW Course',
      closeAria: 'Close',
    },
    path: {
      loadingCourse: (title: string) => `Loading real lessons in ${title}…`,
      errorTitle: 'Course connection failed',
      retry: 'Retry',
      unitLabel: (unit: number, courseTitle: string) => `Unit ${unit} · ${courseTitle}`,
      unitSummary: (firstTitle: string, count: number) => `${firstTitle} & ${count} lessons`,
      startBadge: 'START',
      lessonAria: (index: number, title: string) => `Start Lesson ${index}: ${title}`,
      loadMore: (count: number) => `Load more lessons (${count} total)`,
    },
    player: {
      videoTag: 'Video',
      subtitlesOn: 'CC ON',
      subtitlesOff: 'CC OFF',
      loadingDesc: 'Loading official DW video & exercises…',
      errorTitle: 'Failed to load exercises',
      errorFallback: 'No lesson content received',
      back: 'Back',
      retry: 'Retry',
      outOfHeartsTitle: 'Out of Hearts',
      outOfHeartsDesc: 'Refill your hearts for free and finish this DW lesson!',
      refillHearts: 'Refill 5 Hearts',
      backToMap: 'Back to Path',
      perfectTitle: 'Perfekt! Flawless!',
      completeTitle: 'Sehr gut! Lesson Complete',
      streakIgnitedDesc: (days: number) =>
        `Daily flame lit! You reached a ${days}-day streak!`,
      lessonFinishedDesc: (title: string) =>
        `Completed all official DW exercises for "${title}"`,
      xpLabel: 'XP Earned',
      accuracyLabel: 'Accuracy',
      streakLabel: 'Streak',
      daysUnit: (n: number) => `${n}d`,
      continueBtn: 'Continue',
      exitAria: 'Close',
      playAudioAria: 'Play German audio',
      slowAudioAria: 'Play slowly',
      slowAudioTitle: 'Slow speed',
      optionImageAlt: 'Option image',
      multiSelectHint: 'Multi-select · Choose all correct answers',
      blankPlaceholder: (n: number) => `Blank ${n}`,
      mergeHint: 'Tap letters below in order to spell the German word',
      dialogueSortHint: 'Tap cards below in the correct dialogue order',
      matchImageAlt: 'Matching image',
      dictationHintPrefix: 'Hint: ',
      dictationPlaceholder: 'Type the German sentence you hear…',
      repeatTapCta: 'Tap to listen & repeat',
      correctBanner: 'Sehr gut! Awesome!',
      wrongBannerPrefix: 'Correct answer: ',
      repeatCheckBtn: 'Done repeating, continue',
      checkBtn: 'Check',
      gotItBtn: 'Got it',
    },
    streakStudio: {
      daysStreakSuffix: 'day streak',
      completedTodayDesc: 'Daily flame lit today',
      todoTodayDesc: 'Complete 1 lesson to keep your streak',
      widgetSectionTitle: 'Home Screen Streak Widget',
      reminderTimeLabel: 'Daily Reminder Time',
      freezeTitle: 'Streak Freeze',
      freezeDesc: (count: number) => `${count} left · Auto-protects missed days`,
      freezeActive: 'Active',
      freezeInactive: 'Off',
      testNotifyBtn: 'Test Streak Notification',
      androidNotifSent: 'Sent native Android streak notification — check your tray.',
      browserNotifUnsupported: 'This browser does not support system notifications.',
      browserNotifSent: 'Test streak notification sent!',
      browserNotifDenied: 'Please allow notifications in browser settings.',
    },
    api: {
      nativeCourseError: 'Failed to fetch DW course natively',
      proxyCourseError: (status: number) => `Unable to reach DW course service (HTTP ${status})`,
      nativeLessonError: 'Failed to parse lesson exercises natively',
      proxyLessonError: (status: number) => `Failed to load lesson exercises (HTTP ${status})`,
    },
    grader: {
      imageOption: (n: number) => `Correct image #${n}`,
      allMatched: 'All pairs matched',
    },
  },
} as const;
