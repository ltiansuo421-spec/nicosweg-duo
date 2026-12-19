export type AppLocale = 'en' | 'zh';

export type CefrLevel = 'A1' | 'A2' | 'B1';

export type MascotMood = 'happy' | 'proud' | 'pleading' | 'urgent' | 'frozen';

export type StreakUrgency = 'safe' | 'reminder' | 'urgent' | 'critical' | 'frozen';

export interface DwCourseMeta {
  id: string;
  level: CefrLevel;
  title: string;
  titleEn?: string;
  subtitle: string;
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
  courseImage: string;
  lessonCount: number;
  lessons: DwRealLesson[];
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

export interface RecentDwEntry {
  path: string;
  title: string;
  visitedAt: number;
}

export interface UserProgressState {
  locale: AppLocale;
  activeLevel: CefrLevel;
  activeCoursePath: string;
  skinEnabled: boolean;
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
  recentHistory: RecentDwEntry[];
  reminder: ReminderSettings;
}
