import { describe, expect, it } from 'vitest';
import {
  applyLessonCompletion,
  computeStreakUrgency,
  evaluateStreakOnAppOpen,
  getLocalDateKey,
  getWidgetCopy,
  isAnswerCorrect,
} from './streak';
import { createInitialProgress } from './storage';
import { getCourseDisplay, localizeParserFallbackText } from './i18n';
import { FALLBACK_DW_COURSES } from './dwApi';
import { gradeQuestion } from './exerciseGrader';

describe('streak & exercise logic', () => {
  it('computes urgency states accurately across time of day and protection states', () => {
    expect(
      computeStreakUrgency({
        completedToday: true,
        currentHour: 23,
        reminderHour: 20,
        freezeActive: false,
        streakCount: 5,
      }),
    ).toBe('safe');

    expect(
      computeStreakUrgency({
        completedToday: false,
        currentHour: 23,
        reminderHour: 20,
        freezeActive: true,
        streakCount: 5,
      }),
    ).toBe('frozen');

    expect(
      computeStreakUrgency({
        completedToday: false,
        currentHour: 22,
        reminderHour: 20,
        freezeActive: false,
        streakCount: 5,
      }),
    ).toBe('critical');

    expect(
      computeStreakUrgency({
        completedToday: false,
        currentHour: 20,
        reminderHour: 20,
        freezeActive: false,
        streakCount: 5,
      }),
    ).toBe('urgent');

    expect(
      computeStreakUrgency({
        completedToday: false,
        currentHour: 14,
        reminderHour: 20,
        freezeActive: false,
        streakCount: 5,
      }),
    ).toBe('reminder');
  });

  it('ignites streak once per day and awards XP + Gems idempotently on second lesson', () => {
    const now = new Date(2026, 11, 18, 21, 0, 0);
    const initial = createInitialProgress(now);
    expect(initial.streakCount).toBe(4);

    const afterFirst = applyLessonCompletion(initial, 'a1-u1-l2', 20, now);
    expect(afterFirst.streakCount).toBe(5);
    expect(afterFirst.dailyXp).toBe(20);
    expect(afterFirst.xp).toBe(initial.xp + 20);
    expect(afterFirst.gems).toBe(initial.gems + 15);
    expect(afterFirst.lastCompletedDate).toBe(getLocalDateKey(now));

    const afterSecond = applyLessonCompletion(afterFirst, 'a1-u1-l3', 25, now);
    expect(afterSecond.streakCount).toBe(5);
    expect(afterSecond.dailyXp).toBe(45);
    expect(afterSecond.completedLessonIds).toContain('a1-u1-l3');
  });

  it('auto-consumes a streak freeze when exactly 1 full day is missed', () => {
    const day1 = new Date(2026, 11, 16, 18, 0, 0);
    const day3 = new Date(2026, 11, 18, 10, 0, 0);
    const state = {
      ...createInitialProgress(day1),
      streakCount: 6,
      streakFreezes: 2,
      lastCompletedDate: getLocalDateKey(day1),
    };

    const evaluated = evaluateStreakOnAppOpen(state, day3);
    expect(evaluated.streakCount).toBe(6);
    expect(evaluated.streakFreezes).toBe(1);
    expect(evaluated.freezeActiveDate).toBe('2026-12-17');
  });

  it('resets streak when missed > 1 day or when no freezes remain', () => {
    const day1 = new Date(2026, 11, 15, 18, 0, 0);
    const day4 = new Date(2026, 11, 18, 10, 0, 0);
    const state = {
      ...createInitialProgress(day1),
      streakCount: 9,
      streakFreezes: 2,
      lastCompletedDate: getLocalDateKey(day1),
    };

    const evaluated = evaluateStreakOnAppOpen(state, day4);
    expect(evaluated.streakCount).toBe(0);
  });

  it('normalizes German answers with umlauts, eszett, punctuation and case', () => {
    expect(isAnswerCorrect('  hallo, ich bin nico ', 'Hallo, ich bin Nico!')).toBe(true);
    expect(isAnswerCorrect('Wie heißt du', 'Wie heißt du?')).toBe(true);
    expect(isAnswerCorrect('fünfundvierzig', 'fünfundvierzig')).toBe(true);
    expect(isAnswerCorrect('vierundfünfzig', 'fünfundvierzig')).toBe(false);
  });

  it('returns localized English and Chinese widget copy and course display metadata', () => {
    const enCritical = getWidgetCopy('critical', 5, 'en');
    expect(enCritical.headline).toContain('5-day streak');
    expect(enCritical.badge).toContain('HRS');

    const zhCritical = getWidgetCopy('critical', 5, 'zh');
    expect(zhCritical.headline).toContain('5 天连胜');

    const abcCourse = FALLBACK_DW_COURSES.find((c) => c.id === 'abc')!;
    expect(getCourseDisplay(abcCourse, 'en').title).toBe('ABC German Alphabet');
    expect(getCourseDisplay(abcCourse, 'zh').title).toBe('ABC 德语字母');

    expect(localizeParserFallbackText('配对正确内容', 'en')).toBe('Match the pairs');
    expect(localizeParserFallbackText('Match the pairs', 'zh')).toBe('配对正确内容');

    const matchResultEn = gradeQuestion(
      {
        id: 'm1',
        exerciseTitle: 'Match',
        kind: 'matching',
        prompt: 'Match',
        pairs: [{ id: 'p1', leftText: 'Hallo', rightText: 'Hello' }],
      },
      { matchedIds: ['p1'] },
      'en',
    );
    expect(matchResultEn.isCorrect).toBe(true);
    expect(matchResultEn.correctSummary).toBe('All pairs matched');
  });
});
