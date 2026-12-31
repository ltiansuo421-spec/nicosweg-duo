import type { AppLocale, DwQuestionCard } from '../types/learning';
import { isAnswerCorrect, normalizeGermanAnswer } from './streak';
import { COPY } from './i18n';

export interface GradeInput {
  selectedIds?: string[];
  blankValues?: string[];
  sortedIds?: string[];
  matchedIds?: string[];
  dictationText?: string;
}

export function gradeQuestion(
  card: DwQuestionCard,
  input: GradeInput,
  locale: AppLocale = 'zh',
): {
  isCorrect: boolean;
  correctSummary: string;
} {
  const t = COPY[locale].grader;
  switch (card.kind) {
    case 'image-choice':
    case 'text-choice': {
      const correctOpts = card.options.filter((o) => o.isCorrect);
      const correctIds = correctOpts.map((o) => o.id).sort();
      const picked = [...(input.selectedIds ?? [])].sort();
      const isCorrect =
        correctIds.length > 0 &&
        correctIds.length === picked.length &&
        correctIds.every((id, idx) => id === picked[idx]);
      const correctSummary = correctOpts
        .map((o, idx) => o.label || t.imageOption(idx + 1))
        .join(' / ');
      return { isCorrect, correctSummary };
    }

    case 'cloze': {
      const values = input.blankValues ?? [];
      const isCorrect =
        card.blanks.length > 0 &&
        card.blanks.every((blank, idx) => {
          const val = values[idx] ?? '';
          return blank.accepted.some((ans) => isAnswerCorrect(val, ans));
        });
      const correctSummary = card.blanks
        .map((b) => b.accepted[0] ?? '')
        .filter(Boolean)
        .join(' · ');
      return { isCorrect, correctSummary };
    }

    case 'sorting': {
      const sortedIds = input.sortedIds ?? [];
      const orderedItems = [...card.items].sort((a, b) => a.correctOrder - b.correctOrder);
      const joiner = card.mergeMode ? '' : ' ';
      const userJoined = sortedIds
        .map((id) => card.items.find((i) => i.id === id)?.text ?? '')
        .join(joiner);
      const expectedJoined = orderedItems.map((i) => i.text).join(joiner);
      const isCorrect =
        sortedIds.length === card.items.length &&
        normalizeGermanAnswer(userJoined) === normalizeGermanAnswer(expectedJoined);
      return {
        isCorrect,
        correctSummary: card.mergeMode
          ? expectedJoined
          : orderedItems.map((i) => i.text).join(' → '),
      };
    }

    case 'matching': {
      const matched = input.matchedIds ?? [];
      const isCorrect = matched.length === card.pairs.length;
      return { isCorrect, correctSummary: t.allMatched };
    }

    case 'dictation': {
      const isCorrect = isAnswerCorrect(input.dictationText ?? '', card.expected);
      return { isCorrect, correctSummary: card.expected };
    }

    case 'repeat':
      return { isCorrect: true, correctSummary: card.phrase };
  }
}
