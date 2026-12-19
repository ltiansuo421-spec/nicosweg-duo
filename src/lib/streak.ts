import type { AppLocale, MascotMood, StreakUrgency, UserProgressState } from '../types/learning';

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function daysBetweenDateKeys(olderKey: string, newerKey: string): number {
  const a = parseDateKey(olderKey);
  const b = parseDateKey(newerKey);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / (24 * 60 * 60 * 1000));
}

export function getRecentDateKeys(count: number, now: Date = new Date()): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    keys.push(getLocalDateKey(dt));
  }
  return keys;
}

export function isCompletedToday(
  state: Pick<UserProgressState, 'lastCompletedDate'>,
  now: Date = new Date(),
): boolean {
  return state.lastCompletedDate === getLocalDateKey(now);
}

export function computeStreakUrgency(params: {
  completedToday: boolean;
  currentHour: number;
  reminderHour: number;
  freezeActive: boolean;
  streakCount: number;
}): StreakUrgency {
  const { completedToday, currentHour, reminderHour, freezeActive, streakCount } = params;
  if (completedToday) return 'safe';
  if (freezeActive) return 'frozen';
  if (streakCount <= 0) {
    return currentHour >= reminderHour ? 'urgent' : 'reminder';
  }
  if (currentHour >= 22) return 'critical';
  if (currentHour >= reminderHour) return 'urgent';
  return 'reminder';
}

export function urgencyToMascotMood(urgency: StreakUrgency): MascotMood {
  switch (urgency) {
    case 'safe':
      return 'proud';
    case 'frozen':
      return 'frozen';
    case 'critical':
      return 'urgent';
    case 'urgent':
      return 'pleading';
    default:
      return 'happy';
  }
}

export function getWidgetCopy(
  urgency: StreakUrgency,
  streakCount: number,
  locale: AppLocale = 'zh',
): {
  badge: string;
  headline: string;
  subline: string;
  cta: string;
} {
  if (locale === 'en') {
    switch (urgency) {
      case 'safe':
        return {
          badge: 'DONE TODAY',
          headline: `${streakCount}-day streak secured!`,
          subline: 'Sehr gut! Klara is proud — keep the flame alive tomorrow.',
          cta: '+20 XP',
        };
      case 'frozen':
        return {
          badge: 'FROZEN',
          headline: `${streakCount}-day streak protected`,
          subline: 'Spend 2 minutes today to thaw and ignite your real flame.',
          cta: 'Thaw Now',
        };
      case 'critical':
        return {
          badge: '< 2 HRS LEFT',
          headline: `Save your ${streakCount}-day streak!`,
          subline: 'Klara is knocking! 3 minutes is all it takes to keep it.',
          cta: 'Rescue',
        };
      case 'urgent':
        return {
          badge: 'REMINDER',
          headline:
            streakCount > 0
              ? `Don't lose your ${streakCount}-day streak`
              : 'Start your Day 1 German streak!',
          subline: 'Complete 1 quick Nicos Weg session to light today’s flame.',
          cta: 'Start 3m',
        };
      default:
        return {
          badge: 'DAILY DE',
          headline:
            streakCount > 0 ? `${streakCount}-day streak` : 'Start a German streak today',
          subline: 'Hallo! Practice 1 lesson today to ignite your flame.',
          cta: 'Continue',
        };
    }
  }

  switch (urgency) {
    case 'safe':
      return {
        badge: '今日已打卡',
        headline: `${streakCount} 天连胜稳稳守住！`,
        subline: 'Sehr gut! Nico 为你点赞，明天继续保持火焰',
        cta: '再刷一关 +20 XP',
      };
    case 'frozen':
      return {
        badge: '连胜冻结生效',
        headline: `${streakCount} 天连胜已冰盾保护`,
        subline: '今天仍可花 2 分钟解锁真实连胜火焰',
        cta: '立刻解冻学习',
      };
    case 'critical':
      return {
        badge: '距离断签 < 2 小时！',
        headline: `快救救 ${streakCount} 天连胜！`,
        subline: 'Klara 已经在敲门了！3 分钟就能保住纪录',
        cta: '紧急续命闯关',
      };
    case 'urgent':
      return {
        badge: '连胜提醒',
        headline: streakCount > 0 ? `别让 ${streakCount} 天连胜熄灭` : '开启你的第 1 天德语连胜！',
        subline: '到点学一节 Nicos Weg，5 题即可点亮火焰',
        cta: '马上开始 3 分钟',
      };
    default:
      return {
        badge: '每日德语',
        headline: streakCount > 0 ? `已连胜 ${streakCount} 天` : '今天开始德语连胜',
        subline: 'Hallo! 今天练 1 节即可点亮今日火焰',
        cta: '继续 Nicos Weg',
      };
  }
}

export function evaluateStreakOnAppOpen(
  state: UserProgressState,
  now: Date = new Date(),
): UserProgressState {
  const todayKey = getLocalDateKey(now);
  if (!state.lastCompletedDate) {
    return state;
  }

  const gap = daysBetweenDateKeys(state.lastCompletedDate, todayKey);
  if (gap <= 1) {
    // Still active (completed today or yesterday)
    return {
      ...state,
      dailyXp: gap === 0 ? state.dailyXp : 0,
    };
  }

  if (gap === 2 && state.streakFreezes > 0 && state.freezeActiveDate !== todayKey) {
    // Missed exactly yesterday; consume 1 freeze to save streak
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yesterdayKey = getLocalDateKey(yesterday);
    return {
      ...state,
      dailyXp: 0,
      streakFreezes: state.streakFreezes - 1,
      freezeActiveDate: yesterdayKey,
      lastCompletedDate: yesterdayKey,
    };
  }

  // Streak broken
  return {
    ...state,
    dailyXp: 0,
    streakCount: 0,
    freezeActiveDate: null,
  };
}

export function applyLessonCompletion(
  state: UserProgressState,
  lessonId: string,
  xpEarned: number,
  now: Date = new Date(),
): UserProgressState {
  const todayKey = getLocalDateKey(now);
  const alreadyDoneToday = state.lastCompletedDate === todayKey;
  const gap = state.lastCompletedDate ? daysBetweenDateKeys(state.lastCompletedDate, todayKey) : 99;

  let nextStreak = state.streakCount;
  if (!alreadyDoneToday) {
    if (gap === 1 || state.freezeActiveDate === todayKey) {
      nextStreak = Math.max(1, state.streakCount + 1);
    } else {
      nextStreak = 1;
    }
  }

  const nextCompletedDates = state.completedDates.includes(todayKey)
    ? state.completedDates
    : [...state.completedDates, todayKey].slice(-30);

  const nextCompletedLessons = state.completedLessonIds.includes(lessonId)
    ? state.completedLessonIds
    : [...state.completedLessonIds, lessonId];

  return {
    ...state,
    xp: state.xp + xpEarned,
    dailyXp: (alreadyDoneToday ? state.dailyXp : 0) + xpEarned,
    gems: state.gems + 15,
    streakCount: nextStreak,
    longestStreak: Math.max(state.longestStreak, nextStreak),
    lastCompletedDate: todayKey,
    freezeActiveDate: null,
    completedDates: nextCompletedDates,
    completedLessonIds: nextCompletedLessons,
  };
}

export function normalizeGermanAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:„“"'()]/g, '')
    .replace(/\s+/g, ' ');
}

export function isAnswerCorrect(
  userAnswer: string,
  expectedAnswer: string,
  acceptedAnswers?: string[],
): boolean {
  const normalizedUser = normalizeGermanAnswer(userAnswer);
  const candidates = [expectedAnswer, ...(acceptedAnswers ?? [])].map(normalizeGermanAnswer);
  return candidates.includes(normalizedUser);
}
