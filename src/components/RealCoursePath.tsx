import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Flame,
  Globe,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import type {
  AppLocale,
  DwCourseMeta,
  DwCoursePayload,
  DwRealLesson,
  UserProgressState,
} from '../types/learning';
import { MascotOwl } from './MascotOwl';
import { computeStreakUrgency, isCompletedToday, urgencyToMascotMood } from '../lib/streak';
import { COPY, getCourseDisplay } from '../lib/i18n';

interface RealCoursePathProps {
  locale: AppLocale;
  courses: DwCourseMeta[];
  activeCourse: DwCourseMeta;
  courseData: DwCoursePayload | null;
  loading: boolean;
  error: string;
  progress: UserProgressState;
  onSelectCourse: (course: DwCourseMeta) => void;
  onOpenLesson: (lesson: DwRealLesson) => void;
  onResumeLast: () => void;
  onOpenWidgets: () => void;
  onOpenFullDwSite: () => void;
  onRetry: () => void;
}

const UNIT_PALETTE = [
  {
    banner: 'bg-[#58CC02] border-[#46A302]',
    nodeBg: 'bg-[#58CC02]',
    nodeShadow: 'shadow-[0_6px_0_#46A302]',
    ring: 'ring-[#58CC02]/30',
    badgeText: 'text-[#58CC02]',
  },
  {
    banner: 'bg-[#1CB0F6] border-[#1899D6]',
    nodeBg: 'bg-[#1CB0F6]',
    nodeShadow: 'shadow-[0_6px_0_#1899D6]',
    ring: 'ring-[#1CB0F6]/30',
    badgeText: 'text-[#1CB0F6]',
  },
  {
    banner: 'bg-[#CE82FF] border-[#A560E8]',
    nodeBg: 'bg-[#CE82FF]',
    nodeShadow: 'shadow-[0_6px_0_#A560E8]',
    ring: 'ring-[#CE82FF]/30',
    badgeText: 'text-[#A560E8]',
  },
  {
    banner: 'bg-[#FF9600] border-[#D97706]',
    nodeBg: 'bg-[#FF9600]',
    nodeShadow: 'shadow-[0_6px_0_#D97706]',
    ring: 'ring-[#FF9600]/30',
    badgeText: 'text-[#FF9600]',
  },
] as const;

const SNAKE_OFFSETS = [0, -50, -68, -24, 42, 64, 24];
const LESSONS_PER_UNIT = 4;

export const RealCoursePath: React.FC<RealCoursePathProps> = ({
  locale,
  courses,
  activeCourse,
  courseData,
  loading,
  error,
  progress,
  onSelectCourse,
  onOpenLesson,
  onResumeLast,
  onOpenWidgets,
  onOpenFullDwSite,
  onRetry,
}) => {
  const [query, setQuery] = useState('');
  const [visibleUnits, setVisibleUnits] = useState(5);
  const t = COPY[locale].path;
  const activeCourseDisplay = getCourseDisplay(activeCourse, locale);

  const completedToday = isCompletedToday(progress);
  const urgency = computeStreakUrgency({
    completedToday,
    currentHour: new Date().getHours(),
    reminderHour: progress.reminder.hour,
    freezeActive: Boolean(progress.freezeActiveDate),
    streakCount: progress.streakCount,
  });
  const mascotMood = urgencyToMascotMood(urgency);
  const dailyPct = Math.min(100, Math.round((progress.dailyXp / progress.dailyGoalXp) * 100));

  const levelCourses = useMemo(
    () => courses.filter((c) => c.level === progress.activeLevel),
    [courses, progress.activeLevel],
  );

  const filteredLessons = useMemo(() => {
    const all = courseData?.lessons ?? [];
    if (!query.trim()) return all;
    const q = query.trim().toLowerCase();
    return all.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        String(l.index).includes(q) ||
        l.path.toLowerCase().includes(q),
    );
  }, [courseData, query]);

  const units = useMemo(() => {
    const grouped: { unitIndex: number; lessons: DwRealLesson[] }[] = [];
    for (let i = 0; i < filteredLessons.length; i += LESSONS_PER_UNIT) {
      grouped.push({
        unitIndex: Math.floor(i / LESSONS_PER_UNIT) + 1,
        lessons: filteredLessons.slice(i, i + LESSONS_PER_UNIT),
      });
    }
    return grouped;
  }, [filteredLessons]);

  const firstUncompletedId = useMemo(() => {
    const all = courseData?.lessons ?? [];
    return (
      all.find((l) => !progress.completedLessonIds.includes(l.id))?.id ?? all[0]?.id
    );
  }, [courseData, progress.completedLessonIds]);

  const displayedUnits = query.trim() ? units : units.slice(0, visibleUnits);

  return (
    <div className="px-4 pb-28 pt-3 space-y-4">
      {/* Daily Streak & Quick Resume Real DW Lesson Banner */}
      <div className="duo-card p-3.5 bg-gradient-to-r from-[#FFF8E6] via-white to-[#F0FDE4] border-[#FFE0A3]">
        <div className="flex items-center gap-3">
          <MascotOwl mood={mascotMood} size={56} className="shrink-0 animate-float-slow" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#E58000]">
                <Flame className="h-3.5 w-3.5 fill-[#FF9600] text-[#FF9600] animate-flame" />
                {completedToday
                  ? t.streakLit(progress.streakCount)
                  : t.streakTodo(progress.streakCount)}
              </span>
              <button
                type="button"
                onClick={onOpenWidgets}
                className="text-[11px] font-extrabold text-[#1CB0F6] hover:underline shrink-0"
              >
                {t.widgetsLink}
              </button>
            </div>

            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-2.5 flex-1 rounded-full bg-[#EFEFEF] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#58CC02] to-[#89E219] transition-all duration-500"
                  style={{ width: `${Math.max(dailyPct, 8)}%` }}
                />
              </div>
              <span className="text-[11px] font-black text-[#58A700] tabular-nums">
                {progress.dailyXp}/{progress.dailyGoalXp} XP
              </span>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={onResumeLast}
                className="duo-btn duo-btn-green flex-1 rounded-xl py-1.5 px-2.5 text-[11px] font-black flex items-center justify-center gap-1 truncate"
              >
                <Play className="h-3 w-3 fill-white shrink-0" />
                <span className="truncate">
                  {t.resumePrefix}
                  {progress.lastDwTitle}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenFullDwSite}
                className="duo-btn duo-btn-white rounded-xl py-1.5 px-2.5 text-[11px] font-extrabold flex items-center gap-1 shrink-0"
                title={t.fullSiteTitle}
              >
                <Globe className="h-3.5 w-3.5 text-[#1CB0F6]" />
                {t.fullSiteLabel}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Real DW Course Selector Pills for Current Level */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {levelCourses.map((course) => {
          const active = course.path === activeCourse.path;
          const display = getCourseDisplay(course, locale);
          return (
            <button
              key={course.id}
              type="button"
              onClick={() => {
                setVisibleUnits(5);
                onSelectCourse(course);
              }}
              className={`shrink-0 rounded-2xl border-2 px-3.5 py-2 text-left transition ${
                active
                  ? 'border-[#58CC02] bg-[#F2FEE7] text-[#3A7D00] shadow-[0_3px_0_#C5F09C]'
                  : 'border-[#E5E5E5] bg-white text-[#555] hover:border-[#1CB0F6]'
              }`}
            >
              <div className="text-xs font-black">{display.title}</div>
              <div className="text-[10px] font-bold opacity-75">{display.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* Search across ALL real DW lessons */}
      <div className="flex items-center gap-2 rounded-2xl border-2 border-[#E5E5E5] bg-white px-3 py-2">
        <Search className="h-4 w-4 text-[#999] shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.searchPlaceholder(activeCourseDisplay.title, courseData?.lessonCount ?? '…')}
          className="w-full bg-transparent text-xs font-bold text-[#3C3C3C] placeholder:text-[#AAA] outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-[11px] font-black text-[#1CB0F6]"
          >
            {t.clearSearch}
          </button>
        )}
      </div>

      {/* Loading / Error State */}
      {loading && (
        <div className="duo-card p-8 text-center space-y-2">
          <Loader2 className="h-8 w-8 animate-spin text-[#58CC02] mx-auto" />
          <div className="text-sm font-black text-[#3C3C3C]">{t.loadingTitle}</div>
          <div className="text-xs font-semibold text-[#888]">
            {t.loadingDesc(activeCourseDisplay.title)}
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="duo-card p-5 text-center space-y-3 border-[#FFB8B8] bg-[#FFF5F5]">
          <div className="text-sm font-black text-[#EA2B2B]">{t.errorTitle}</div>
          <div className="text-xs font-semibold text-[#777]">{error}</div>
          <button
            type="button"
            onClick={onRetry}
            className="duo-btn duo-btn-blue rounded-xl px-4 py-2 text-xs font-black inline-flex items-center gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t.retryButton}
          </button>
        </div>
      )}

      {/* Real DW Lessons Rendered as Duolingo Snake Path! */}
      {!loading && !error && displayedUnits.length > 0 && (
        <div className="space-y-5">
          {displayedUnits.map((unit) => {
            const theme = UNIT_PALETTE[(unit.unitIndex - 1) % UNIT_PALETTE.length];
            const firstIdx = unit.lessons[0]?.index ?? 1;
            const lastIdx = unit.lessons[unit.lessons.length - 1]?.index ?? firstIdx;

            return (
              <section key={unit.unitIndex} className="space-y-5">
                {/* Unit Banner */}
                <div className={`rounded-2xl border-b-4 px-4 py-3 text-white shadow-sm ${theme.banner}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-white/85">
                        {t.unitTag(unit.unitIndex, firstIdx, lastIdx)}
                      </div>
                      <h2 className="mt-0.5 text-base font-black leading-snug">
                        {t.unitHeading(activeCourseDisplay.title, unit.unitIndex)}
                      </h2>
                    </div>
                    <span className="rounded-xl bg-black/15 px-2.5 py-1 text-[10px] font-black shrink-0">
                      {t.tapToEnter}
                    </span>
                  </div>
                </div>

                {/* Snake Path Nodes */}
                <div className="relative flex flex-col items-center gap-5 py-1">
                  {unit.lessons.map((lesson, idxInUnit) => {
                    const offset =
                      SNAKE_OFFSETS[(unit.unitIndex * 2 + idxInUnit) % SNAKE_OFFSETS.length];
                    const isDone = progress.completedLessonIds.includes(lesson.id);
                    const isCurrent = lesson.id === firstUncompletedId;
                    const isBoss = idxInUnit === unit.lessons.length - 1;

                    return (
                      <div
                        key={lesson.id}
                        className="relative flex flex-col items-center"
                        style={{ transform: `translateX(${offset}px)` }}
                      >
                        {isCurrent && (
                          <div className="mb-1.5 animate-bounce">
                            <div
                              className={`rounded-xl border-2 border-[#E5E5E5] bg-white px-3 py-1 text-[11px] font-black shadow-sm ${theme.badgeText}`}
                            >
                              {t.startBadge}
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenLesson(lesson)}
                          className={`duo-btn relative flex h-[72px] w-[72px] items-center justify-center rounded-full text-white ${
                            isDone
                              ? 'bg-[#FFC800] shadow-[0_6px_0_#E5B400]'
                              : `${theme.nodeBg} ${theme.nodeShadow}`
                          } ${isCurrent ? `ring-8 ${theme.ring}` : ''}`}
                          aria-label={t.lessonAria(lesson.index, lesson.title)}
                        >
                          {isDone ? (
                            <Check className="h-8 w-8 stroke-[3.5] text-white" />
                          ) : isBoss ? (
                            <Crown className="h-7 w-7 fill-white/25 text-white" />
                          ) : (
                            <Star className="h-7 w-7 fill-white/30 text-white" />
                          )}

                          <span className="absolute -bottom-1 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-[#3C3C3C] px-1 text-[10px] font-black text-white">
                            {lesson.index}
                          </span>
                        </button>

                        <div className="mt-2 max-w-[175px] text-center">
                          <div className="text-xs font-black text-[#3C3C3C] leading-snug">
                            {lesson.title}
                          </div>
                          <div className="text-[10px] font-bold text-[#999]">
                            {t.lessonSubtitle(lesson.index)}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {unit.unitIndex === 1 && (
                    <div className="pointer-events-none absolute right-2 top-24 opacity-95 hidden min-[370px]:block">
                      <MascotOwl mood="happy" size={64} className="animate-float-slow" />
                    </div>
                  )}
                </div>
              </section>
            );
          })}

          {!query.trim() && visibleUnits < units.length && (
            <button
              type="button"
              onClick={() => setVisibleUnits((v) => v + 6)}
              className="duo-btn duo-btn-white w-full rounded-2xl py-3.5 text-xs font-black text-[#1CB0F6]"
            >
              {t.loadMore(displayedUnits.length, units.length, filteredLessons.length)}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
