import type {
  AppLocale,
  DwCourseMeta,
  DwCoursePayload,
  DwLessonDetailPayload,
} from '../types/learning';
import { COPY } from './i18n';

export const DW_PROXY_ORIGIN = 'http://127.0.0.1:5174';

interface NativeAndroidDwBridge {
  fetchCourseJson?: (coursePath: string) => string;
  fetchLessonJson?: (lessonPath: string) => string;
  fetchVttText?: (subtitleUrl: string) => string;
  syncStreak?: (payloadJson: string) => void;
  openReminderSettings?: () => void;
}

function getNativeBridge(): NativeAndroidDwBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { NicoDuoNativeDw?: NativeAndroidDwBridge };
  return w.NicoDuoNativeDw ?? null;
}

export function isRunningInAndroidApk(): boolean {
  return Boolean(getNativeBridge());
}

export const FALLBACK_DW_COURSES: DwCourseMeta[] = [
  {
    id: 'nicos-weg-a1',
    level: 'A1',
    title: 'Nicos Weg · A1',
    titleEn: 'Nicos Weg · A1',
    subtitle: '零基础情景剧全 77 课',
    subtitleEn: '77-lesson beginner telenovela',
    path: '/en/nicos-weg/c-36519789',
    color: 'green',
  },
  {
    id: 'nicos-weg-a2',
    level: 'A2',
    title: 'Nicos Weg · A2',
    titleEn: 'Nicos Weg · A2',
    subtitle: '初级进阶全 77 课',
    subtitleEn: '77-lesson elementary course',
    path: '/en/nicos-weg/c-36519797',
    color: 'blue',
  },
  {
    id: 'nicos-weg-b1',
    level: 'B1',
    title: 'Nicos Weg · B1',
    titleEn: 'Nicos Weg · B1',
    subtitle: '中级冲刺全套课程',
    subtitleEn: 'Full intermediate course',
    path: '/de/nicos-weg/c-36519718',
    color: 'purple',
  },
  {
    id: 'deutschtrainer',
    level: 'A1',
    title: 'Deutschtrainer',
    titleEn: 'Deutschtrainer',
    subtitle: '日常高频词汇训练',
    subtitleEn: 'Everyday vocabulary trainer',
    path: '/en/deutschtrainer/c-56705009',
    color: 'orange',
  },
  {
    id: 'abc',
    level: 'A1',
    title: 'ABC 德语字母',
    titleEn: 'ABC German Alphabet',
    subtitle: '字母表与发音入门',
    subtitleEn: 'Alphabet & pronunciation starter',
    path: '/en/abc/c-39621991',
    color: 'green',
  },
  {
    id: 'harry-a1',
    level: 'A1',
    title: 'Harry · A1',
    titleEn: 'Harry · A1',
    subtitle: '时间囚徒互动闯关 A1',
    subtitleEn: 'Interactive adventure A1',
    path: '/en/harry-gefangen-in-der-zeit-a1/c-55727738',
    color: 'blue',
  },
  {
    id: 'harry-a2',
    level: 'A2',
    title: 'Harry · A2',
    titleEn: 'Harry · A2',
    subtitle: '时间囚徒互动闯关 A2',
    subtitleEn: 'Interactive adventure A2',
    path: '/en/harry-gefangen-in-der-zeit-a2/c-60901596',
    color: 'orange',
  },
  {
    id: 'jojo-b1',
    level: 'B1',
    title: 'Jojo sucht das Glück',
    titleEn: 'Jojo sucht das Glück',
    subtitle: '科隆留学生情景剧 B1',
    subtitleEn: 'Cologne student telenovela B1',
    path: '/de/jojo-sucht-das-gl%C3%BCck/c-53437698',
    color: 'purple',
  },
];

export async function fetchDwCourses(): Promise<DwCourseMeta[]> {
  if (getNativeBridge()) {
    return FALLBACK_DW_COURSES;
  }
  try {
    const res = await fetch(`${DW_PROXY_ORIGIN}/__nicoduo__/api/courses`);
    if (!res.ok) return FALLBACK_DW_COURSES;
    const data = (await res.json()) as { courses?: DwCourseMeta[] };
    return data.courses && data.courses.length > 0 ? data.courses : FALLBACK_DW_COURSES;
  } catch {
    return FALLBACK_DW_COURSES;
  }
}

export async function fetchDwCourseLessons(
  coursePath: string,
  locale: AppLocale = 'en',
): Promise<DwCoursePayload> {
  const native = getNativeBridge();
  if (native?.fetchCourseJson) {
    // Run off main paint tick via Promise so spinner renders smoothly
    return await new Promise<DwCoursePayload>((resolve, reject) => {
      window.setTimeout(() => {
        try {
          const raw = native.fetchCourseJson!(coursePath);
          const parsed = JSON.parse(raw) as DwCoursePayload & { error?: string };
          if (parsed.error && (!parsed.lessons || parsed.lessons.length === 0)) {
            reject(new Error(parsed.error));
          } else {
            resolve(parsed);
          }
        } catch (err) {
          reject(err instanceof Error ? err : new Error(COPY[locale].api.nativeCourseError));
        }
      }, 20);
    });
  }

  const res = await fetch(
    `${DW_PROXY_ORIGIN}/__nicoduo__/api/course?path=${encodeURIComponent(coursePath)}`,
  );
  if (!res.ok) {
    throw new Error(COPY[locale].api.proxyCourseError(res.status));
  }
  return (await res.json()) as DwCoursePayload;
}

export async function fetchDwLessonDetail(
  lessonPath: string,
  locale: AppLocale = 'en',
): Promise<DwLessonDetailPayload> {
  const native = getNativeBridge();
  if (native?.fetchLessonJson) {
    return await new Promise<DwLessonDetailPayload>((resolve, reject) => {
      window.setTimeout(() => {
        try {
          const raw = native.fetchLessonJson!(lessonPath);
          const parsed = JSON.parse(raw) as DwLessonDetailPayload & { error?: string };
          if (parsed.error && (!parsed.questions || parsed.questions.length === 0)) {
            reject(new Error(parsed.error));
          } else {
            resolve(parsed);
          }
        } catch (err) {
          reject(err instanceof Error ? err : new Error(COPY[locale].api.nativeLessonError));
        }
      }, 20);
    });
  }

  const res = await fetch(
    `${DW_PROXY_ORIGIN}/__nicoduo__/api/lesson?path=${encodeURIComponent(lessonPath)}`,
  );
  if (!res.ok) {
    throw new Error(COPY[locale].api.proxyLessonError(res.status));
  }
  return (await res.json()) as DwLessonDetailPayload;
}

export function getProxiedVttUrl(subtitleUrl: string): string {
  const native = getNativeBridge();
  if (native?.fetchVttText) {
    try {
      const vtt = native.fetchVttText(subtitleUrl);
      if (vtt) {
        const blob = new Blob([vtt], { type: 'text/vtt;charset=utf-8' });
        return URL.createObjectURL(blob);
      }
    } catch {
      return subtitleUrl;
    }
  }
  return `${DW_PROXY_ORIGIN}/__nicoduo__/api/vtt?url=${encodeURIComponent(subtitleUrl)}`;
}
