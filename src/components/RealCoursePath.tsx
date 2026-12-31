import React, { useMemo, useState } from 'react';
import { Check, Crown, Loader2, RefreshCw, Star } from 'lucide-react';
import type {
  AppLocale,
  DwCourseMeta,
  DwCoursePayload,
  DwRealLesson,
  UserProgressState,
} from '../types/learning';
import { COPY, getCourseDisplay } from '../lib/i18n';
import { MascotOwl } from './MascotOwl';

interface RealCoursePathProps {
  locale: AppLocale;
  activeCourse: DwCourseMeta;
  courseData: DwCoursePayload | null;
  loading: boolean;
  error: string;
  progress: UserProgressState;
  onOpenLesson: (lesson: DwRealLesson) => void;
  onRetry: () => void;
}

const UNIT_PALETTE = [
  {
    banner: 'bg-[#58CC02] border-[#46A302]',
    nodeBg: 'bg-[#58CC02]',
    nodeShadow: 'shadow-[0_6px_0_#46A302]',
    ring: 'ring-[#58CC02]/25',
    badgeText: 'text-[#58CC02]',
  },
  {
    banner: 'bg-[#CE82FF] border-[#A560E8]',
    nodeBg: 'bg-[#CE82FF]',
    nodeShadow: 'shadow-[0_6px_0_#A560E8]',
    ring: 'ring-[#CE82FF]/25',
    badgeText: 'text-[#A560E8]',
  },
  {
    banner: 'bg-[#1CB0F6] border-[#1899D6]',
    nodeBg: 'bg-[#1CB0F6]',
    nodeShadow: 'shadow-[0_6px_0_#1899D6]',
    ring: 'ring-[#1CB0F6]/25',
    badgeText: 'text-[#1CB0F6]',
  },
  {
    banner: 'bg-[#FF9600] border-[#D97706]',
    nodeBg: 'bg-[#FF9600]',
    nodeShadow: 'shadow-[0_6px_0_#D97706]',
    ring: 'ring-[#FF9600]/25',
    badgeText: 'text-[#FF9600]',
  },
] as const;

const SNAKE_OFFSETS = [0, -52, -70, -24, 44, 66, 24];
const LESSONS_PER_UNIT = 4;

export const RealCoursePath: React.FC<RealCoursePathProps> = ({
  locale,
  activeCourse,
  courseData,
  loading,
  error,
  progress,
  onOpenLesson,
  onRetry,
}) => {
  const [visibleUnits, setVisibleUnits] = useState(5);
  const t = COPY[locale].path;
  const courseDisplay = getCourseDisplay(activeCourse, locale);

  const units = useMemo(() => {
    const all = courseData?.lessons ?? [];
    const grouped: { unitIndex: number; lessons: DwRealLesson[] }[] = [];
    for (let i = 0; i < all.length; i += LESSONS_PER_UNIT) {
      grouped.push({
        unitIndex: Math.floor(i / LESSONS_PER_UNIT) + 1,
        lessons: all.slice(i, i + LESSONS_PER_UNIT),
      });
    }
    return grouped;
  }, [courseData]);

  const firstUncompletedId = useMemo(() => {
    const all = courseData?.lessons ?? [];
    return (
      all.find((l) => !progress.completedLessonIds.includes(l.id))?.id ?? all[0]?.id
    );
  }, [courseData, progress.completedLessonIds]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 px-6 text-center">
        <MascotOwl mood="happy" size={84} className="animate-float-slow" />
        <Loader2 className="mt-4 h-7 w-7 animate-spin text-[#58CC02]" />
        <p className="mt-3 text-sm font-black text-[#4B4B4B]">
          {t.loadingCourse(courseDisplay.title)}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 pt-20 text-center space-y-4">
        <MascotOwl mood="pleading" size={84} className="mx-auto" />
        <div className="text-sm font-black text-[#3C3C3C]">{t.errorTitle}</div>
        <div className="text-xs font-bold text-[#888]">{error}</div>
        <button
          type="button"
          onClick={onRetry}
          className="duo-btn duo-btn-green rounded-2xl px-6 py-3 text-sm font-black inline-flex items-center gap-2"
        >
          <RefreshCw className="h-4 w-4" />
          {t.retry}
        </button>
      </div>
    );
  }

  const displayedUnits = units.slice(0, visibleUnits);

  return (
    <div className="px-4 pb-24 pt-3 space-y-7">
      {displayedUnits.map((unit) => {
        const theme = UNIT_PALETTE[(unit.unitIndex - 1) % UNIT_PALETTE.length];
        const firstLesson = unit.lessons[0];

        return (
          <section key={unit.unitIndex} className="space-y-6">
            {/* Pure Duolingo Unit Banner */}
            <div className={`rounded-2xl border-b-4 px-4 py-3.5 text-white ${theme.banner}`}>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/80">
                {t.unitLabel(unit.unitIndex, courseDisplay.title)}
              </div>
              <h2 className="mt-0.5 text-lg font-black leading-snug">
                {firstLesson
                  ? t.unitSummary(firstLesson.title, unit.lessons.length)
                  : courseDisplay.title}
              </h2>
            </div>

            {/* Pure Duolingo S-Curve Stepping Stones */}
            <div className="relative flex flex-col items-center gap-6 py-2">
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
                      <div className="mb-2 animate-bounce">
                        <div
                          className={`rounded-xl border-2 border-[#E5E5E5] bg-white px-4 py-1 text-xs font-black tracking-wide shadow-xs ${theme.badgeText}`}
                        >
                          {t.startBadge}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson)}
                      className={`duo-btn relative flex h-[74px] w-[74px] items-center justify-center rounded-full text-white ${
                        isDone
                          ? 'bg-[#FFC800] shadow-[0_6px_0_#E5B400]'
                          : `${theme.nodeBg} ${theme.nodeShadow}`
                      } ${isCurrent ? `ring-8 ${theme.ring}` : ''}`}
                      aria-label={t.lessonAria(lesson.index, lesson.title)}
                    >
                      {isDone ? (
                        <Check className="h-8 w-8 stroke-[3.5] text-white" />
                      ) : isBoss ? (
                        <Crown className="h-8 w-8 fill-white/25 text-white" />
                      ) : (
                        <Star className="h-8 w-8 fill-white/30 text-white" />
                      )}
                    </button>

                    <div className="mt-2 max-w-[168px] text-center text-xs font-black text-[#4B4B4B] leading-snug">
                      {lesson.index}. {lesson.title}
                    </div>
                  </div>
                );
              })}

              {unit.unitIndex === 1 && (
                <div className="pointer-events-none absolute right-3 top-28 hidden min-[360px]:block">
                  <MascotOwl mood="happy" size={70} className="animate-float-slow" />
                </div>
              )}
            </div>
          </section>
        );
      })}

      {visibleUnits < units.length && (
        <button
          type="button"
          onClick={() => setVisibleUnits((v) => v + 5)}
          className="duo-btn duo-btn-white w-full rounded-2xl py-3.5 text-sm font-black text-[#1CB0F6]"
        >
          {t.loadMore(courseData?.lessonCount ?? 0)}
        </button>
      )}
    </div>
  );
};
