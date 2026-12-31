export type AppLocale = 'zh' | 'en';

export type CefrLevel = 'A1' | 'A2' | 'B1';

export type MascotMood = 'happy' | 'proud' | 'pleading' | 'urgent' | 'frozen';

export type StreakUrgency = 'safe' | 'reminder' | 'urgent' | 'critical' | 'frozen';

export interface DwCourseMeta {
  id: string;
  level: CefrLevel;
  title: string;
  subtitle: string;
  titleEn?: string;
  subtitleEn?: string;
  path: string;
  color: 'green' | 'blue' | 'purple' | 'orange';
}

export interface DwRealLesson {
  id: string;
  index: number;
  title: string;
  path: string;
  dwUrl: string;
}

export interface DwCoursePayload {
  coursePath: string;
  courseTitle: string;
  courseDescription: string;
  lessonCount: number;
  lessons: DwRealLesson[];
  fetchedAt: number;
}

export interface DwVideo {
  id: string;
  title: string;
  posterUrl: string | null;
  hlsUrl: string;
  duration: string;
  subtitleUrl: string | null;
}

export interface DwVocabEntry {
  german: string;
  meaning: string;
  audioUrl: string | null;
}

export interface DwChoiceOption {
  id: string;
  label: string;
  imageUrl?: string | null;
  isCorrect: boolean;
}

export interface DwMatchPair {
  id: string;
  leftText: string;
  leftImageUrl?: string | null;
  rightText: string;
  rightImageUrl?: string | null;
}

export interface DwSortItem {
  id: string;
  text: string;
  correctOrder: number;
}

export interface DwClozeBlank {
  accepted: string[];
}

export type DwQuestionCard =
  | {
      id: string;
      exerciseTitle: string;
      kind: 'image-choice' | 'text-choice';
      prompt: string;
      instruction?: string;
      audioUrl?: string | null;
      imageUrl?: string | null;
      video?: DwVideo | null;
      multiSelect: boolean;
      tip?: string;
      options: DwChoiceOption[];
    }
  | {
      id: string;
      exerciseTitle: string;
      kind: 'cloze';
      prompt: string;
      instruction?: string;
      template: string;
      blanks: DwClozeBlank[];
      wordBank: string[];
      mode: 'word-bank' | 'typing';
      audioUrl?: string | null;
      imageUrl?: string | null;
      video?: DwVideo | null;
      tip?: string;
    }
  | {
      id: string;
      exerciseTitle: string;
      kind: 'sorting';
      mergeMode: boolean;
      prompt: string;
      instruction?: string;
      audioUrl?: string | null;
      imageUrl?: string | null;
      video?: DwVideo | null;
      tip?: string;
      items: DwSortItem[];
    }
  | {
      id: string;
      exerciseTitle: string;
      kind: 'matching';
      prompt: string;
      instruction?: string;
      audioUrl?: string | null;
      video?: DwVideo | null;
      tip?: string;
      pairs: DwMatchPair[];
    }
  | {
      id: string;
      exerciseTitle: string;
      kind: 'dictation';
      prompt: string;
      hint?: string;
      instruction?: string;
      expected: string;
      audioUrl?: string | null;
      video?: DwVideo | null;
      tip?: string;
    }
  | {
      id: string;
      exerciseTitle: string;
      kind: 'repeat';
      prompt: string;
      instruction?: string;
      phrase: string;
      audioUrl?: string | null;
      imageUrl?: string | null;
      video?: DwVideo | null;
      tip?: string;
    };

export interface DwLessonDetailPayload {
  lessonId: string;
  lessonPath: string;
  title: string;
  dwUrl: string;
  video: DwVideo | null;
  totalExercisePages: number;
  questionCount: number;
  questions: DwQuestionCard[];
  vocab: DwVocabEntry[];
  fetchedAt: number;
}

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
  eveningNagEnabled: boolean;
  widgetSize: '2x2' | '4x2' | 'lock';
  widgetTheme: 'classic' | 'dark' | 'sunset';
}

export interface UserProgressState {
  locale: AppLocale;
  activeLevel: CefrLevel;
  activeCoursePath: string;
  xp: number;
  dailyXp: number;
  dailyGoalXp: number;
  gems: number;
  hearts: number;
  maxHearts: number;
  streakCount: number;
  longestStreak: number;
  streakFreezes: number;
  freezeActiveDate: string | null;
  lastCompletedDate: string | null;
  completedDates: string[];
  completedLessonIds: string[];
  mistakesCount: number;
  lastDwPath: string;
  lastDwTitle: string;
  savedVocab: DwVocabEntry[];
  reminder: ReminderSettings;
}
