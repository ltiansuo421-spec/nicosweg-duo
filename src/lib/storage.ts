import type { AppLocale, UserProgressState } from '../types/learning';
import { evaluateStreakOnAppOpen, getLocalDateKey } from './streak';
import { DW_HOME_PATH } from './dwApi';
import {
  detectInitialLocale,
  getDefaultHomeTitle,
  getDefaultLessonTitle,
} from './i18n';

const STORAGE_KEY = 'nicoduo_dw_wrapper_v2';

export function createInitialProgress(
  now: Date = new Date(),
  locale: AppLocale = detectInitialLocale(),
): UserProgressState {
  const recentCompleted: string[] = [];
  for (let i = 4; i >= 1; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    recentCompleted.push(getLocalDateKey(d));
  }
  const yesterday = recentCompleted[recentCompleted.length - 1];

  return {
    locale,
    activeLevel: 'A1',
    activeCoursePath: '/en/nicos-weg/c-36519789',
    skinEnabled: true,
    xp: 140,
    dailyXp: 0,
    dailyGoalXp: 30,
    gems: 320,
    hearts: 5,
    maxHearts: 5,
    streakCount: 4,
    longestStreak: 7,
    streakFreezes: 2,
    freezeActiveDate: null,
    lastCompletedDate: yesterday,
    completedDates: recentCompleted,
    completedLessonIds: [],
    mistakesCount: 0,
    lastDwPath: '/en/hallo/l-37250531',
    lastDwTitle: getDefaultLessonTitle(locale),
    recentHistory: [
      {
        path: DW_HOME_PATH,
        title: getDefaultHomeTitle(locale),
        visitedAt: now.getTime(),
      },
    ],
    reminder: {
      enabled: true,
      hour: 20,
      minute: 30,
      eveningNagEnabled: true,
      widgetSize: '4x2',
      widgetTheme: 'classic',
    },
  };
}

export function loadProgress(): UserProgressState {
  const urlLocale =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('lang')?.toLowerCase()
      : null;
  const forcedLocale: AppLocale | null =
    urlLocale === 'en' || urlLocale === 'en-us'
      ? 'en'
      : urlLocale === 'zh' || urlLocale === 'zh-cn'
        ? 'zh'
        : null;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialProgress(new Date(), forcedLocale ?? detectInitialLocale());
    }
    const parsed = JSON.parse(raw) as Partial<UserProgressState>;
    const resolvedLocale: AppLocale =
      forcedLocale ?? (parsed.locale === 'en' || parsed.locale === 'zh' ? parsed.locale : detectInitialLocale());
    const defaults = createInitialProgress(new Date(), resolvedLocale);
    const merged: UserProgressState = {
      ...defaults,
      ...parsed,
      locale: resolvedLocale,
      reminder: {
        ...defaults.reminder,
        ...(parsed.reminder ?? {}),
      },
    };
    return evaluateStreakOnAppOpen(merged);
  } catch {
    return createInitialProgress(new Date(), forcedLocale ?? detectInitialLocale());
  }
}

export function saveProgress(state: UserProgressState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    syncToNativeAndroidWidget(state);
  } catch {
    // Ignore storage quota errors
  }
}

export function syncToNativeAndroidWidget(state: UserProgressState): void {
  const cap = (window as unknown as {
    Capacitor?: {
      Plugins?: {
        StreakWidgetBridge?: {
          updateStreakWidget: (payload: Record<string, unknown>) => Promise<void>;
        };
      };
    };
  }).Capacitor;

  if (cap?.Plugins?.StreakWidgetBridge) {
    void cap.Plugins.StreakWidgetBridge.updateStreakWidget({
      streakCount: state.streakCount,
      completedToday: state.lastCompletedDate === getLocalDateKey(),
      dailyXp: state.dailyXp,
      dailyGoalXp: state.dailyGoalXp,
      reminderHour: state.reminder.hour,
      reminderMinute: state.reminder.minute,
      freezeActive: Boolean(state.freezeActiveDate),
      lastDwPath: state.lastDwPath,
      locale: state.locale,
    });
  }
}
