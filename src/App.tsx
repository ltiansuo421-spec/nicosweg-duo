import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  Flame,
  Gem,
  Globe,
  Heart,
  Home,
  History,
  Languages,
  RotateCcw,
  Shield,
  Smartphone,
  Trophy,
  User,
} from 'lucide-react';
import type {
  AppLocale,
  CefrLevel,
  DwCourseMeta,
  DwCoursePayload,
  DwRealLesson,
  ReminderSettings,
  UserProgressState,
} from './types/learning';
import {
  DW_HOME_PATH,
  FALLBACK_DW_COURSES,
  fetchDwCourseLessons,
  fetchDwCourses,
} from './lib/dwApi';
import {
  COPY,
  WEEKDAY_LABELS,
  getDefaultHomeTitle,
  getDefaultLessonTitle,
} from './lib/i18n';
import { createInitialProgress, loadProgress, saveProgress } from './lib/storage';
import {
  applyLessonCompletion,
  getLocalDateKey,
  getRecentDateKeys,
  isCompletedToday,
} from './lib/streak';
import { playFeedbackTone } from './lib/speech';
import { RealCoursePath } from './components/RealCoursePath';
import { LiveDwViewer } from './components/LiveDwViewer';
import { StreakWidgetStudio } from './components/StreakWidgetStudio';
import { MascotOwl } from './components/MascotOwl';

type ActiveTab = 'learn' | 'dwsite' | 'widget' | 'profile';

export function App() {
  const [progress, setProgress] = useState<UserProgressState>(() => loadProgress());
  const [activeTab, setActiveTab] = useState<ActiveTab>('learn');
  const [mobileFrame, setMobileFrame] = useState<boolean>(true);
  const [toast, setToast] = useState<string>('');

  const locale: AppLocale = progress.locale;
  const t = COPY[locale];

  // Real DW course catalog & lessons state
  const [courses, setCourses] = useState<DwCourseMeta[]>(FALLBACK_DW_COURSES);
  const [courseCache, setCourseCache] = useState<Record<string, DwCoursePayload>>({});
  const [courseLoading, setCourseLoading] = useState<boolean>(false);
  const [courseError, setCourseError] = useState<string>('');

  // Active embedded DW lesson/page opened from the Snake Path
  const [openedDwPage, setOpenedDwPage] = useState<{ path: string; title: string } | null>(null);
  // Active path for the "官网" tab
  const [dwSitePath, setDwSitePath] = useState<string>(DW_HOME_PATH);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
    document.title = t.docTitle;
  }, [locale, t.docTitle]);

  // Fetch official course metadata list from local DW wrapper proxy
  useEffect(() => {
    void fetchDwCourses().then(setCourses);
  }, []);

  const activeCourse = useMemo(() => {
    const exact = courses.find((c) => c.path === progress.activeCoursePath);
    if (exact && exact.level === progress.activeLevel) return exact;
    return courses.find((c) => c.level === progress.activeLevel) ?? courses[0];
  }, [courses, progress.activeCoursePath, progress.activeLevel]);

  const loadCourseData = useCallback(
    async (coursePath: string, force = false) => {
      if (!force && courseCache[coursePath]) return;
      setCourseLoading(true);
      setCourseError('');
      try {
        const data = await fetchDwCourseLessons(coursePath, locale);
        setCourseCache((prev) => ({ ...prev, [coursePath]: data }));
      } catch (err) {
        setCourseError(err instanceof Error ? err.message : t.proxyConnectError);
      } finally {
        setCourseLoading(false);
      }
    },
    [courseCache, locale, t.proxyConnectError],
  );

  useEffect(() => {
    if (activeCourse) {
      void loadCourseData(activeCourse.path);
    }
  }, [activeCourse, loadCourseData]);

  // Daily foreground reminder scheduler
  useEffect(() => {
    if (!progress.reminder.enabled) return;
    const timer = window.setInterval(() => {
      const now = new Date();
      if (
        !isCompletedToday(progress, now) &&
        now.getHours() === progress.reminder.hour &&
        now.getMinutes() === progress.reminder.minute
      ) {
        const sentKey = `nicoduo_notified_${getLocalDateKey(now)}`;
        if (!sessionStorage.getItem(sentKey)) {
          sessionStorage.setItem(sentKey, '1');
          setToast(t.reminderToast(progress.streakCount));
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(t.reminderNotifTitle(progress.streakCount), {
              body: t.reminderNotifBody(progress.lastDwTitle),
              icon: '/icon.svg',
            });
          }
        }
      }
    }, 20000);
    return () => window.clearInterval(timer);
  }, [progress, t]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const completedToday = isCompletedToday(progress);

  const handleToggleLocale = () => {
    const nextLocale: AppLocale = locale === 'en' ? 'zh' : 'en';
    const oldDefaultLesson = getDefaultLessonTitle(locale);
    const oldDefaultHome = getDefaultHomeTitle(locale);
    setProgress((prev) => ({
      ...prev,
      locale: nextLocale,
      lastDwTitle:
        prev.lastDwTitle === oldDefaultLesson
          ? getDefaultLessonTitle(nextLocale)
          : prev.lastDwTitle,
      recentHistory: prev.recentHistory.map((item) =>
        item.title === oldDefaultHome
          ? { ...item, title: getDefaultHomeTitle(nextLocale) }
          : item,
      ),
    }));
  };

  const handleSetLevel = (level: CefrLevel) => {
    const firstCourse = courses.find((c) => c.level === level) ?? courses[0];
    setOpenedDwPage(null);
    setActiveTab('learn');
    setProgress((prev) => ({
      ...prev,
      activeLevel: level,
      activeCoursePath: firstCourse.path,
    }));
  };

  const handleSelectCourse = (course: DwCourseMeta) => {
    setProgress((prev) => ({
      ...prev,
      activeLevel: course.level,
      activeCoursePath: course.path,
    }));
  };

  const handleOpenRealLesson = (lesson: DwRealLesson) => {
    setOpenedDwPage({ path: lesson.path, title: `${lesson.index}. ${lesson.title}` });
    setActiveTab('learn');
  };

  const handleDwRouteChange = useCallback(
    (info: { path: string; title: string; isExercise: boolean; isLesson: boolean }) => {
      setProgress((prev) => {
        const cleanedHistory = prev.recentHistory.filter((h) => h.path !== info.path);
        return {
          ...prev,
          lastDwPath: info.path,
          lastDwTitle: info.title,
          recentHistory: [
            { path: info.path, title: info.title, visitedAt: Date.now() },
            ...cleanedHistory,
          ].slice(0, 12),
        };
      });
    },
    [],
  );

  const handleEarnRealDwXp = useCallback(
    (payload: { xp: number; path: string; title: string; lessonId?: string }) => {
      playFeedbackTone('correct');
      const willIgnite = !isCompletedToday(progress);
      setProgress((prev) =>
        applyLessonCompletion(
          prev,
          payload.lessonId || payload.path,
          payload.xp,
        ),
      );
      setToast(
        willIgnite ? t.xpIgniteToast(payload.xp) : t.xpSyncToast(payload.xp),
      );
    },
    [progress, t],
  );

  const handleUpdateReminder = (patch: Partial<ReminderSettings>) => {
    setProgress((prev) => ({
      ...prev,
      reminder: { ...prev.reminder, ...patch },
    }));
  };

  const handleBuyFreeze = () => {
    setProgress((prev) => {
      if (prev.gems < 100) return prev;
      return {
        ...prev,
        gems: prev.gems - 100,
        streakFreezes: prev.streakFreezes + 1,
      };
    });
    setToast(t.freezeBoughtToast);
  };

  const handleToggleFreezeDemo = () => {
    const today = getLocalDateKey();
    setProgress((prev) => ({
      ...prev,
      freezeActiveDate: prev.freezeActiveDate === today ? null : today,
    }));
  };

  const last7Days = useMemo(() => {
    const labels = WEEKDAY_LABELS[locale];
    return getRecentDateKeys(7).map((key) => {
      const [y, m, d] = key.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      return {
        key,
        label: labels[dt.getDay()],
        done: progress.completedDates.includes(key),
      };
    });
  }, [progress.completedDates, locale]);

  const isViewingLiveDw = activeTab === 'dwsite' || (activeTab === 'learn' && openedDwPage !== null);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#EEF7E6] via-[#F4F7FA] to-[#E6F4FE] flex flex-col items-center justify-center sm:py-4 sm:px-4">
      {/* Desktop Presentation Helper Bar */}
      <div className="hidden sm:flex w-full max-w-[430px] items-center justify-between mb-2 px-1 text-xs font-bold text-[#666]">
        <span className="inline-flex items-center gap-1.5 truncate">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#58CC02] shrink-0" />
          <span className="truncate">{t.desktopHeader}</span>
        </span>
        <button
          type="button"
          onClick={() => setMobileFrame((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E5E5E5] px-2.5 py-1 text-[11px] font-extrabold text-[#4B4B4B] hover:border-[#1CB0F6] shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#1CB0F6]" />
          {mobileFrame ? t.switchWideMode : t.switchPhoneFrame}
        </button>
      </div>

      {/* Mobile Phone Shell */}
      <div
        className={`relative flex flex-col bg-white overflow-hidden transition-all ${
          mobileFrame
            ? 'w-full sm:w-[420px] h-screen sm:h-[852px] sm:rounded-[38px] sm:border-[8px] sm:border-[#23272F] sm:shadow-[0_24px_70px_rgba(0,0,0,0.18)]'
            : 'w-full max-w-[560px] h-screen sm:h-[92vh] sm:rounded-3xl sm:border-2 sm:border-[#E5E5E5] sm:shadow-xl'
        }`}
      >
        {/* Toast Banner */}
        {toast && (
          <div className="pointer-events-none absolute left-3 right-3 top-14 z-50 rounded-2xl border-2 border-[#58CC02] bg-[#F2FEE7] px-3.5 py-2.5 text-xs font-black text-[#3A7D00] shadow-lg">
            {toast}
          </div>
        )}

        {/* Top Duolingo Stats Header */}
        <header className="sticky top-0 z-30 border-b-2 border-[#EFEFEF] bg-white/95 backdrop-blur px-3.5 py-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            {/* German Flag + CEFR Switcher */}
            <div className="flex items-center gap-1.5">
              <div
                className="flex h-6 w-8 flex-col overflow-hidden rounded-md border border-black/15 shadow-xs shrink-0"
                title="Deutsch · DW Learn German"
              >
                <div className="h-1/3 bg-[#1E1E1E]" />
                <div className="h-1/3 bg-[#DD0000]" />
                <div className="h-1/3 bg-[#FFCE00]" />
              </div>
              <div className="flex rounded-xl bg-[#F3F5F7] p-0.5">
                {(['A1', 'A2', 'B1'] as CefrLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleSetLevel(lvl)}
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-black transition ${
                      progress.activeLevel === lvl
                        ? 'bg-white text-[#58CC02] shadow-xs'
                        : 'text-[#8A8A8A] hover:text-[#4B4B4B]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Language Toggle + Streak / Gems / Hearts */}
            <div className="flex items-center gap-2 text-sm font-black tabular-nums">
              <button
                type="button"
                onClick={handleToggleLocale}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E5E5] bg-[#F7F9FA] px-2 py-0.5 text-[11px] font-black text-[#4B4B4B] hover:border-[#1CB0F6] hover:text-[#1CB0F6] transition"
                title={t.languageSwitchAria}
                aria-label={t.languageSwitchAria}
              >
                <Languages className="h-3.5 w-3.5 text-[#1CB0F6]" />
                {locale === 'en' ? '中文' : 'EN'}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('widget')}
                className="flex items-center gap-1 text-[#FF9600]"
                title={t.streakButtonTitle}
              >
                <Flame
                  className={`h-5 w-5 ${
                    completedToday
                      ? 'fill-[#FF9600] text-[#FF9600] animate-flame'
                      : 'text-[#CFCFCF] fill-[#E5E5E5]'
                  }`}
                />
                <span className={completedToday ? 'text-[#FF9600]' : 'text-[#999]'}>
                  {progress.streakCount}
                </span>
              </button>

              <div className="flex items-center gap-1 text-[#1CB0F6]" title={t.gemsTitle}>
                <Gem className="h-4.5 w-4.5 fill-[#1CB0F6]/25 text-[#1CB0F6]" />
                <span>{progress.gems}</span>
              </div>

              <div className="flex items-center gap-1 text-[#FF4B4B]" title={t.heartsTitle}>
                <Heart className="h-4.5 w-4.5 fill-[#FF4B4B] text-[#FF4B4B]" />
                <span>{progress.hearts}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className={`flex-1 bg-[#FAFAFA] ${isViewingLiveDw ? 'overflow-hidden' : 'overflow-y-auto no-scrollbar'}`}>
          {activeTab === 'learn' && openedDwPage === null && (
            <RealCoursePath
              locale={locale}
              courses={courses}
              activeCourse={activeCourse}
              courseData={courseCache[activeCourse.path] ?? null}
              loading={courseLoading}
              error={courseError}
              progress={progress}
              onSelectCourse={handleSelectCourse}
              onOpenLesson={handleOpenRealLesson}
              onResumeLast={() =>
                setOpenedDwPage({
                  path: progress.lastDwPath || '/en/hallo/l-37250531',
                  title: progress.lastDwTitle || 'DW Learn German',
                })
              }
              onOpenWidgets={() => setActiveTab('widget')}
              onOpenFullDwSite={() => {
                setDwSitePath(DW_HOME_PATH);
                setActiveTab('dwsite');
              }}
              onRetry={() => void loadCourseData(activeCourse.path, true)}
            />
          )}

          {activeTab === 'learn' && openedDwPage !== null && (
            <LiveDwViewer
              locale={locale}
              dwPath={openedDwPage.path}
              initialTitle={openedDwPage.title}
              skinEnabled={progress.skinEnabled}
              showBackToPath
              onToggleSkin={() =>
                setProgress((prev) => ({ ...prev, skinEnabled: !prev.skinEnabled }))
              }
              onBackToPath={() => setOpenedDwPage(null)}
              onRouteChange={handleDwRouteChange}
              onEarnXp={handleEarnRealDwXp}
            />
          )}

          {activeTab === 'dwsite' && (
            <LiveDwViewer
              locale={locale}
              dwPath={dwSitePath}
              initialTitle={t.dwSiteInitialTitle}
              skinEnabled={progress.skinEnabled}
              showBackToPath={false}
              onToggleSkin={() =>
                setProgress((prev) => ({ ...prev, skinEnabled: !prev.skinEnabled }))
              }
              onRouteChange={handleDwRouteChange}
              onEarnXp={handleEarnRealDwXp}
            />
          )}

          {activeTab === 'widget' && (
            <StreakWidgetStudio
              locale={locale}
              progress={progress}
              onUpdateReminder={handleUpdateReminder}
              onStartQuickLesson={() => {
                setOpenedDwPage({
                  path: progress.lastDwPath || '/en/hallo/l-37250531',
                  title: progress.lastDwTitle || t.quickStartFallbackTitle,
                });
                setActiveTab('learn');
              }}
              onBuyFreeze={handleBuyFreeze}
              onToggleFreezeDemo={handleToggleFreezeDemo}
            />
          )}

          {activeTab === 'profile' && (
            <div className="p-4 pb-28 space-y-4">
              <div className="duo-card p-4 bg-gradient-to-br from-[#F2FEE7] to-white flex items-center gap-3.5">
                <MascotOwl mood={completedToday ? 'proud' : 'happy'} size={72} />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-black text-[#58A700] uppercase">
                    {t.profile.subtitle}
                  </div>
                  <h2 className="text-lg font-black text-[#3C3C3C]">{t.profile.heading}</h2>
                  <p className="mt-0.5 text-xs font-semibold text-[#777] truncate">
                    {t.profile.recentPrefix}
                    {progress.lastDwTitle}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="duo-card p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#888]">
                    <Flame className="h-4 w-4 text-[#FF9600] fill-[#FF9600]" />
                    {t.profile.currentStreak}
                  </div>
                  <div className="mt-1 text-2xl font-black text-[#FF9600]">
                    {t.profile.daysUnit(progress.streakCount)}
                  </div>
                  <div className="text-[11px] font-semibold text-[#999]">
                    {t.profile.longestStreak(progress.longestStreak)}
                  </div>
                </div>
                <div className="duo-card p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#888]">
                    <Trophy className="h-4 w-4 text-[#FFC800]" />
                    {t.profile.totalXp}
                  </div>
                  <div className="mt-1 text-2xl font-black text-[#58CC02]">
                    {progress.xp} XP
                  </div>
                  <div className="text-[11px] font-semibold text-[#999]">
                    {t.profile.todayXp(progress.dailyXp, progress.dailyGoalXp)}
                  </div>
                </div>
                <div className="duo-card p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#888]">
                    <Shield className="h-4 w-4 text-[#1CB0F6]" />
                    {t.profile.streakFreezes}
                  </div>
                  <div className="mt-1 text-2xl font-black text-[#1CB0F6]">
                    {t.profile.countUnit(progress.streakFreezes)}
                  </div>
                  <div className="text-[11px] font-semibold text-[#999]">{t.profile.freezeDesc}</div>
                </div>
                <div className="duo-card p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#888]">
                    <Check className="h-4 w-4 text-[#58CC02]" />
                    {t.profile.completedLessons}
                  </div>
                  <div className="mt-1 text-2xl font-black text-[#3C3C3C]">
                    {t.profile.lessonsUnit(progress.completedLessonIds.length)}
                  </div>
                  <div className="text-[11px] font-semibold text-[#999]">{t.profile.syncedFromLive}</div>
                </div>
              </div>

              {/* 7-Day Streak Calendar */}
              <div className="duo-card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-[#3C3C3C]">{t.profile.calendarTitle}</span>
                  <span className="text-xs font-extrabold text-[#FF9600]">
                    {completedToday ? t.profile.todayLit : t.profile.todayPending}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-7 gap-1.5 text-center">
                  {last7Days.map((day) => (
                    <div key={day.key} className="flex flex-col items-center gap-1">
                      <span className="text-[11px] font-bold text-[#888]">{day.label}</span>
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${
                          day.done
                            ? 'border-[#FF9600] bg-[#FF9600] text-white'
                            : 'border-[#E5E5E5] bg-[#F7F7F7] text-[#CCC]'
                        }`}
                      >
                        {day.done ? <Check className="h-4 w-4 stroke-[3]" /> : '·'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Real DW Pages History */}
              <div className="duo-card p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-sm font-black text-[#3C3C3C]">
                  <History className="h-4 w-4 text-[#1CB0F6]" />
                  {t.profile.recentHistoryTitle}
                </div>
                <div className="space-y-1.5">
                  {progress.recentHistory.slice(0, 6).map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        setOpenedDwPage({ path: item.path, title: item.title });
                        setActiveTab('learn');
                      }}
                      className="w-full rounded-xl border-2 border-[#EFEFEF] bg-[#FAFAFA] px-3 py-2 text-left hover:border-[#1CB0F6] transition flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-xs font-black text-[#3C3C3C]">
                        {item.title}
                      </span>
                      <span className="text-[10px] font-bold text-[#1CB0F6] shrink-0">
                        {t.profile.openLink}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setProgress(createInitialProgress(new Date(), locale));
                  setToast(t.resetToast);
                }}
                className="duo-btn duo-btn-white w-full rounded-2xl py-3 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t.profile.resetButton}
              </button>
            </div>
          )}
        </main>

        {/* Bottom 4-Tab Mobile Navigation */}
        <nav className="sticky bottom-0 z-30 grid grid-cols-4 border-t-2 border-[#EFEFEF] bg-white px-2 py-1.5 shrink-0">
          {[
            { id: 'learn' as const, label: t.tabs.learn, icon: Home },
            { id: 'dwsite' as const, label: t.tabs.dwsite, icon: Globe },
            { id: 'widget' as const, label: t.tabs.widget, icon: BellRing, badge: !completedToday },
            { id: 'profile' as const, label: t.tabs.profile, icon: User },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'learn' && activeTab === 'learn') {
                    setOpenedDwPage(null);
                  }
                  setActiveTab(tab.id);
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 transition ${
                  active
                    ? 'bg-[#EAF7FE] text-[#1CB0F6] border-2 border-[#BDE5FB]'
                    : 'text-[#8A8A8A] border-2 border-transparent hover:text-[#4B4B4B]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-black">{tab.label}</span>
                {tab.badge && (
                  <span className="absolute right-4 top-1.5 h-2.5 w-2.5 rounded-full bg-[#FF4B4B] ring-2 ring-white" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default App;
