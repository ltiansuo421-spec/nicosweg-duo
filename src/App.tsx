import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Flame,
  Heart,
  Home,
  Languages,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AppLocale,
  DwCourseMeta,
  DwCoursePayload,
  DwLessonDetailPayload,
  DwRealLesson,
  ReminderSettings,
  UserProgressState,
} from './types/learning';
import {
  FALLBACK_DW_COURSES,
  fetchDwCourseLessons,
  fetchDwCourses,
  fetchDwLessonDetail,
} from './lib/dwApi';
import { COPY, getCourseDisplay } from './lib/i18n';
import { loadProgress, saveProgress } from './lib/storage';
import {
  applyLessonCompletion,
  getLocalDateKey,
  isCompletedToday,
} from './lib/streak';
import { speakGerman } from './lib/speech';
import { RealCoursePath } from './components/RealCoursePath';
import { RealLessonPlayer } from './components/RealLessonPlayer';
import { StreakWidgetStudio } from './components/StreakWidgetStudio';

type ActiveTab = 'learn' | 'streak' | 'vocab';

export function App() {
  const [progress, setProgress] = useState<UserProgressState>(() => loadProgress());
  const [activeTab, setActiveTab] = useState<ActiveTab>('learn');
  const [courseDrawerOpen, setCourseDrawerOpen] = useState(false);

  const [courses, setCourses] = useState<DwCourseMeta[]>(FALLBACK_DW_COURSES);
  const [courseCache, setCourseCache] = useState<Record<string, DwCoursePayload>>({});
  const [courseLoading, setCourseLoading] = useState(false);
  const [courseError, setCourseError] = useState('');

  // Active real DW lesson player state
  const [activeLessonMeta, setActiveLessonMeta] = useState<DwRealLesson | null>(null);
  const [lessonCache, setLessonCache] = useState<Record<string, DwLessonDetailPayload>>({});
  const [lessonLoading, setLessonLoading] = useState(false);
  const [lessonError, setLessonError] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const locale: AppLocale = progress.locale;
  const t = COPY[locale];

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
    document.title = t.docTitle;
  }, [locale, t.docTitle]);

  useEffect(() => {
    void fetchDwCourses().then(setCourses);
  }, []);

  const activeCourse = useMemo(() => {
    return (
      courses.find((c) => c.path === progress.activeCoursePath) ?? courses[0]
    );
  }, [courses, progress.activeCoursePath]);

  const loadCourseData = useCallback(
    async (coursePath: string, force = false) => {
      if (!force && courseCache[coursePath]) return;
      setCourseLoading(true);
      setCourseError('');
      try {
        const data = await fetchDwCourseLessons(coursePath, locale);
        setCourseCache((prev) => ({ ...prev, [coursePath]: data }));
      } catch (err) {
        setCourseError(err instanceof Error ? err.message : t.app.courseLoadError);
      } finally {
        setCourseLoading(false);
      }
    },
    [courseCache, locale, t.app.courseLoadError],
  );

  useEffect(() => {
    if (activeCourse) {
      void loadCourseData(activeCourse.path);
    }
  }, [activeCourse, loadCourseData]);

  const openRealLesson = useCallback(
    async (lesson: DwRealLesson, force = false) => {
      setActiveLessonMeta(lesson);
      setLessonError('');
      if (!force && lessonCache[lesson.path]) return;

      setLessonLoading(true);
      try {
        const detail = await fetchDwLessonDetail(lesson.path, locale);
        setLessonCache((prev) => ({ ...prev, [lesson.path]: detail }));
        if (detail.vocab.length > 0) {
          setProgress((prev) => {
            const existing = new Set(prev.savedVocab.map((v) => v.german));
            const merged = [
              ...detail.vocab.filter((v) => !existing.has(v.german)),
              ...prev.savedVocab,
            ].slice(0, 120);
            return {
              ...prev,
              lastDwPath: lesson.path,
              lastDwTitle: detail.title,
              savedVocab: merged,
            };
          });
        }
      } catch (err) {
        setLessonError(err instanceof Error ? err.message : t.app.lessonLoadError);
      } finally {
        setLessonLoading(false);
      }
    },
    [lessonCache, locale, t.app.lessonLoadError],
  );

  const completedToday = isCompletedToday(progress);

  const handleToggleLocale = () => {
    setProgress((prev) => ({
      ...prev,
      locale: prev.locale === 'en' ? 'zh' : 'en',
    }));
  };

  const handleSelectCourse = (course: DwCourseMeta) => {
    setCourseDrawerOpen(false);
    setActiveTab('learn');
    setProgress((prev) => ({
      ...prev,
      activeLevel: course.level,
      activeCoursePath: course.path,
    }));
  };

  const handleStartNextLesson = () => {
    const lessons = courseCache[activeCourse.path]?.lessons ?? [];
    const next =
      lessons.find((l) => !progress.completedLessonIds.includes(l.id)) ??
      lessons[0];
    if (next) {
      setActiveTab('learn');
      void openRealLesson(next);
    }
  };

  const handleUpdateReminder = (patch: Partial<ReminderSettings>) => {
    setProgress((prev) => ({
      ...prev,
      reminder: { ...prev.reminder, ...patch },
    }));
  };

  const playVocabAudio = (audioUrl: string | null, german: string) => {
    if (audioUrl) {
      try {
        audioRef.current?.pause();
        const a = new Audio(audioUrl);
        audioRef.current = a;
        void a.play().catch(() => speakGerman(german, 0.94));
        return;
      } catch {
        // Fallback to TTS
      }
    }
    speakGerman(german, 0.94);
  };

  return (
    <div className="min-h-screen w-full bg-[#F3F5F7] flex items-center justify-center sm:py-5 sm:px-4">
      {/* Clean Responsive Mobile Shell — Fits Any Viewport Without Outer Scroll */}
      <div className="relative flex flex-col bg-white overflow-hidden w-full sm:w-[412px] h-screen sm:h-[min(844px,calc(100vh-28px))] sm:rounded-[38px] sm:border-[8px] sm:border-[#23272F] sm:shadow-[0_24px_64px_rgba(0,0,0,0.16)]">
        {/* Authentic Minimal Duolingo Top Bar (Course Flag · Language · Streak · Hearts) */}
        <header className="sticky top-0 z-30 flex h-[54px] items-center justify-between border-b-2 border-[#EFEFEF] bg-white px-4 shrink-0">
          <button
            type="button"
            onClick={() => setCourseDrawerOpen(true)}
            className="flex items-center gap-2 rounded-xl py-1 pr-2 hover:bg-[#F5F5F5] transition"
            aria-label={t.app.switchCourseAria}
          >
            <div className="flex h-6 w-8 flex-col overflow-hidden rounded-md border border-black/15 shrink-0">
              <div className="h-1/3 bg-[#1E1E1E]" />
              <div className="h-1/3 bg-[#DD0000]" />
              <div className="h-1/3 bg-[#FFCE00]" />
            </div>
            <span className="text-sm font-black text-[#4B4B4B]">{activeCourse.level}</span>
            <ChevronDown className="h-4 w-4 text-[#AFAFAF]" />
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleLocale}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5E5E5] bg-[#F7F9FA] px-2 py-1 text-[11px] font-black text-[#4B4B4B] hover:border-[#1CB0F6] hover:text-[#1CB0F6] transition"
              aria-label={t.app.switchLanguageAria}
              title={t.app.switchLanguageAria}
            >
              <Languages className="h-3.5 w-3.5 text-[#1CB0F6]" />
              {locale === 'en' ? '中文' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('streak')}
              className="flex items-center gap-1 rounded-xl px-2 py-1 hover:bg-[#FFF8E6] transition"
              aria-label={t.app.streakAria}
            >
              <Flame
                className={`h-5 w-5 ${
                  completedToday
                    ? 'fill-[#FF9600] text-[#FF9600] animate-flame'
                    : 'fill-[#E5E5E5] text-[#CFCFCF]'
                }`}
              />
              <span
                className={`text-sm font-black tabular-nums ${
                  completedToday ? 'text-[#FF9600]' : 'text-[#AFAFAF]'
                }`}
              >
                {progress.streakCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (progress.hearts < progress.maxHearts) {
                  setProgress((prev) => ({ ...prev, hearts: prev.maxHearts }));
                }
              }}
              className="flex items-center gap-1 rounded-xl px-1.5 py-1"
              aria-label={t.app.heartsAria}
            >
              <Heart className="h-5 w-5 fill-[#FF4B4B] text-[#FF4B4B]" />
              <span className="text-sm font-black text-[#FF4B4B] tabular-nums">
                {progress.hearts}
              </span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto no-scrollbar bg-white">
          {activeTab === 'learn' && (
            <RealCoursePath
              locale={locale}
              activeCourse={activeCourse}
              courseData={courseCache[activeCourse.path] ?? null}
              loading={courseLoading}
              error={courseError}
              progress={progress}
              onOpenLesson={(lesson) => void openRealLesson(lesson)}
              onRetry={() => void loadCourseData(activeCourse.path, true)}
            />
          )}

          {activeTab === 'streak' && (
            <StreakWidgetStudio
              locale={locale}
              progress={progress}
              onUpdateReminder={handleUpdateReminder}
              onStartQuickLesson={handleStartNextLesson}
              onToggleFreezeDemo={() => {
                const today = getLocalDateKey();
                setProgress((prev) => ({
                  ...prev,
                  freezeActiveDate: prev.freezeActiveDate === today ? null : today,
                }));
              }}
            />
          )}

          {activeTab === 'vocab' && (
            <div className="px-4 pb-24 pt-4 space-y-3">
              <h2 className="text-lg font-black text-[#3C3C3C]">{t.app.vocabTitle}</h2>
              {progress.savedVocab.length === 0 ? (
                <div className="duo-card p-8 text-center space-y-3">
                  <p className="text-sm font-black text-[#4B4B4B]">
                    {t.app.vocabEmpty}
                  </p>
                  <button
                    type="button"
                    onClick={handleStartNextLesson}
                    className="duo-btn duo-btn-green rounded-2xl px-5 py-2.5 text-sm font-black"
                  >
                    {t.app.startFirstLesson}
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {progress.savedVocab.map((item) => (
                    <div
                      key={item.german}
                      className="duo-card p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-base font-black text-[#3C3C3C]">{item.german}</div>
                        <div className="text-xs font-bold text-[#777]">{item.meaning}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => playVocabAudio(item.audioUrl, item.german)}
                        className="duo-btn duo-btn-white h-10 w-10 shrink-0 rounded-xl flex items-center justify-center text-[#1CB0F6]"
                        aria-label={t.app.speakAria(item.german)}
                      >
                        <Volume2 className="h-5 w-5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>

        {/* Clean 3-Tab Duolingo Bottom Navigation */}
        <nav className="sticky bottom-0 z-30 grid grid-cols-3 border-t-2 border-[#EFEFEF] bg-white px-3 py-2 shrink-0">
          {[
            { id: 'learn' as const, label: t.app.tabs.learn, icon: Home },
            { id: 'streak' as const, label: t.app.tabs.streak, icon: Flame, dot: !completedToday },
            { id: 'vocab' as const, label: t.app.tabs.vocab, icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 transition ${
                  active
                    ? 'bg-[#EAF7FE] text-[#1CB0F6] border-2 border-[#BDE5FB]'
                    : 'text-[#AFAFAF] border-2 border-transparent hover:text-[#4B4B4B]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-black">{tab.label}</span>
                {tab.dot && (
                  <span className="absolute right-7 top-1.5 h-2.5 w-2.5 rounded-full bg-[#FF4B4B] ring-2 ring-white" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Course Switcher Bottom Sheet (Hidden until tapping the German Flag) */}
        {courseDrawerOpen && (
          <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/40">
            <div className="rounded-t-3xl bg-white p-5 pb-6 max-h-[75%] overflow-y-auto no-scrollbar space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-[#3C3C3C]">{t.app.drawerTitle}</h3>
                <button
                  type="button"
                  onClick={() => setCourseDrawerOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-[#888] hover:bg-[#F3F5F7]"
                  aria-label={t.app.closeAria}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-2">
                {courses.map((course) => {
                  const selected = course.path === activeCourse.path;
                  const display = getCourseDisplay(course, locale);
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => handleSelectCourse(course)}
                      className={`duo-btn w-full rounded-2xl border-2 px-4 py-3 text-left flex items-center justify-between ${
                        selected
                          ? 'border-[#58CC02] bg-[#F2FEE7] text-[#3A7D00] shadow-[0_3px_0_#C5F09C]'
                          : 'border-[#E5E5E5] bg-white text-[#3C3C3C] shadow-[0_3px_0_#E5E5E5]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-black">{display.title}</div>
                        <div className="text-xs font-bold opacity-75">{display.subtitle}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-black/5 px-2 py-0.5 text-[11px] font-black">
                          {course.level}
                        </span>
                        {selected && <Check className="h-4 w-4 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Fullscreen Real DW Lesson & One-Card-Per-Screen Duolingo Player */}
        {activeLessonMeta && (
          <RealLessonPlayer
            locale={locale}
            lessonTitle={`${activeLessonMeta.index}. ${activeLessonMeta.title}`}
            lessonData={lessonCache[activeLessonMeta.path] ?? null}
            loading={lessonLoading}
            error={lessonError}
            hearts={progress.hearts}
            streakCount={progress.streakCount}
            willIgniteStreakToday={!completedToday}
            onLoseHeart={() =>
              setProgress((prev) => ({ ...prev, hearts: Math.max(0, prev.hearts - 1) }))
            }
            onRefillHearts={() =>
              setProgress((prev) => ({ ...prev, hearts: prev.maxHearts }))
            }
            onComplete={(res) => {
              setProgress((prev) => ({
                ...applyLessonCompletion(prev, activeLessonMeta.id, res.xpEarned),
                mistakesCount: prev.mistakesCount + res.mistakes,
              }));
              setActiveLessonMeta(null);
            }}
            onClose={() => setActiveLessonMeta(null)}
            onRetry={() => void openRealLesson(activeLessonMeta, true)}
          />
        )}
      </div>
    </div>
  );
}

export default App;
