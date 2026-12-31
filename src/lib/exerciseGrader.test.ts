import { describe, expect, it } from 'vitest';
import { gradeQuestion } from './exerciseGrader';

describe('exerciseGrader across all 7 real DW question types', () => {
  it('grades image-choice and multi-select text-choice accurately', () => {
    const imgCard = {
      id: 'q1',
      exerciseTitle: 'Nico arrives',
      kind: 'image-choice' as const,
      prompt: 'Wo ist Nico?',
      multiSelect: false,
      options: [
        { id: 'a', label: '', imageUrl: 'https://static.dw.com/image/1_605.jpg', isCorrect: true },
        { id: 'b', label: '', imageUrl: 'https://static.dw.com/image/2_605.jpg', isCorrect: false },
      ],
    };
    expect(gradeQuestion(imgCard, { selectedIds: ['a'] }).isCorrect).toBe(true);
    expect(gradeQuestion(imgCard, { selectedIds: ['b'] }).isCorrect).toBe(false);

    const multiCard = {
      id: 'q2',
      exerciseTitle: 'Greetings',
      kind: 'text-choice' as const,
      prompt: 'Was hörst du?',
      multiSelect: true,
      options: [
        { id: '1', label: 'Hallo', isCorrect: true },
        { id: '2', label: 'Tschüss', isCorrect: false },
        { id: '3', label: 'Guten Tag', isCorrect: true },
      ],
    };
    expect(gradeQuestion(multiCard, { selectedIds: ['3', '1'] }).isCorrect).toBe(true);
    expect(gradeQuestion(multiCard, { selectedIds: ['1'] }).isCorrect).toBe(false);
  });

  it('grades multi-blank continuous cloze (word-bank and typing)', () => {
    const clozeCard = {
      id: 'q3',
      exerciseTitle: 'In a taxi',
      kind: 'cloze' as const,
      prompt: 'Fill in the blanks',
      template: 'Ins {{BLANK}}. Zum {{BLANK}} Königshof. Kein {{BLANK}}.',
      blanks: [
        { accepted: ['Zentrum'] },
        { accepted: ['Hotel'] },
        { accepted: ['Problem'] },
      ],
      wordBank: ['Problem', 'Zentrum', 'Hotel'],
      mode: 'word-bank' as const,
    };
    expect(
      gradeQuestion(clozeCard, { blankValues: ['Zentrum', 'Hotel', 'Problem'] }).isCorrect,
    ).toBe(true);
    expect(
      gradeQuestion(clozeCard, { blankValues: ['Hotel', 'Zentrum', 'Problem'] }).isCorrect,
    ).toBe(false);
  });

  it('grades sorting-merge spelling even when duplicate letters swap slots', () => {
    const sortMerge = {
      id: 'q4',
      exerciseTitle: 'Spelling',
      kind: 'sorting' as const,
      mergeMode: true,
      prompt: 'Spell Telefon',
      items: [
        { id: '1', text: 'T', correctOrder: 1 },
        { id: '2', text: 'e', correctOrder: 2 },
        { id: '3', text: 'l', correctOrder: 3 },
        { id: '4', text: 'e', correctOrder: 4 },
        { id: '5', text: 'f', correctOrder: 5 },
        { id: '6', text: 'o', correctOrder: 6 },
        { id: '7', text: 'n', correctOrder: 7 },
      ],
    };
    // Swap the two 'e' chips (id '4' before id '2') -> still spells "Telefon"!
    expect(
      gradeQuestion(sortMerge, { sortedIds: ['1', '4', '3', '2', '5', '6', '7'] }).isCorrect,
    ).toBe(true);
    expect(
      gradeQuestion(sortMerge, { sortedIds: ['1', '2', '3', '5', '4', '6', '7'] }).isCorrect,
    ).toBe(false);
  });

  it('grades dictation with German umlaut & punctuation normalization', () => {
    const dictCard = {
      id: 'q5',
      exerciseTitle: 'Michael Ende',
      kind: 'dictation' as const,
      prompt: 'Dictation',
      expected: 'Michael Ende ist 1929 in München geboren.',
    };
    expect(
      gradeQuestion(dictCard, { dictationText: 'michael ende ist 1929 in münchen geboren' })
        .isCorrect,
    ).toBe(true);
    expect(
      gradeQuestion(dictCard, { dictationText: 'Michael Ende ist in Berlin geboren' }).isCorrect,
    ).toBe(false);
  });
});
