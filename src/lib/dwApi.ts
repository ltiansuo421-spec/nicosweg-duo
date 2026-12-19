import type { AppLocale, DwCourseMeta, DwCoursePayload } from '../types/learning';
import { COPY } from './i18n';

export const DW_PROXY_ORIGIN = 'http://127.0.0.1:5174';
export const DW_HOME_PATH = '/en/learn-german/s-9528';

export const FALLBACK_DW_COURSES: DwCourseMeta[] = [
  {
    id: 'nicos-weg-a1',
    level: 'A1',
    title: 'Nicos Weg · A1',
    titleEn: 'Nicos Weg · A1',
    subtitle: '零基础情景剧全 77 课 · DW 旗舰课',
    subtitleEn: '77-lesson beginner telenovela · DW flagship',
    path: '/en/nicos-weg/c-36519789',
    color: 'green',
  },
  {
    id: 'nicos-weg-a2',
    level: 'A2',
    title: 'Nicos Weg · A2',
    titleEn: 'Nicos Weg · A2',
    subtitle: '初级进阶情景剧全 77 课',
    subtitleEn: '77-lesson elementary continuation course',
    path: '/en/nicos-weg/c-36519797',
    color: 'blue',
  },
  {
    id: 'nicos-weg-b1',
    level: 'B1',
    title: 'Nicos Weg · B1',
    titleEn: 'Nicos Weg · B1',
    subtitle: '中级冲刺全套课程（德语界面）',
    subtitleEn: 'Full intermediate course (German UI)',
    path: '/de/nicos-weg/c-36519718',
    color: 'purple',
  },
  {
    id: 'deutschtrainer',
    level: 'A1',
    title: 'Deutschtrainer',
    titleEn: 'Deutschtrainer',
    subtitle: '日常高频词汇与短句训练',
    subtitleEn: 'High-frequency everyday words & phrases',
    path: '/en/deutschtrainer/c-56705009',
    color: 'orange',
  },
  {
    id: 'abc',
    level: 'A1',
    title: 'ABC 德语字母',
    titleEn: 'ABC German Alphabet',
    subtitle: '德语字母表与发音入门',
    subtitleEn: 'German alphabet & pronunciation starter',
    path: '/en/abc/c-39621991',
    color: 'green',
  },
  {
    id: 'harry-a1',
    level: 'A1',
    title: 'Harry · A1',
    titleEn: 'Harry · A1',
    subtitle: '《时间囚徒 Harry》互动闯关 A1',
    subtitleEn: 'Harry – gefangen in der Zeit interactive A1',
    path: '/en/harry-gefangen-in-der-zeit-a1/c-55727738',
    color: 'blue',
  },
  {
    id: 'harry-a2',
    level: 'A2',
    title: 'Harry · A2',
    titleEn: 'Harry · A2',
    subtitle: '《时间囚徒 Harry》互动闯关 A2',
    subtitleEn: 'Harry – gefangen in der Zeit interactive A2',
    path: '/en/harry-gefangen-in-der-zeit-a2/c-60901596',
    color: 'orange',
  },
  {
    id: 'jojo-b1',
    level: 'B1',
    title: 'Jojo sucht das Glück',
    titleEn: 'Jojo sucht das Glück',
    subtitle: '科隆留学生肥皂剧 B1 课程',
    subtitleEn: 'Cologne student telenovela B1 course',
    path: '/de/jojo-sucht-das-gl%C3%BCck/c-53437698',
    color: 'purple',
  },
  {
    id: 'ticket-berlin',
    level: 'B1',
    title: 'Ticket nach Berlin',
    titleEn: 'Ticket nach Berlin',
    subtitle: '穿越德国旅行真人秀 B1 课程',
    subtitleEn: 'Travel reality show across Germany (B1)',
    path: '/de/ticket-nach-berlin/c-55320903',
    color: 'blue',
  },
];

export function buildWrappedDwUrl(
  dwPath: string,
  skinEnabled: boolean,
  locale: AppLocale = 'en',
): string {
  const clean = dwPath.startsWith('http')
    ? dwPath.replace(/^https?:\/\/learngerman\.dw\.com/i, '')
    : dwPath.startsWith('/')
      ? dwPath
      : `/${dwPath}`;

  const params: string[] = [`nicoduo_lang=${locale}`];
  if (!skinEnabled) {
    params.push('nicoduo_raw=1');
  }
  const sep = clean.includes('?') ? '&' : '?';
  return `${DW_PROXY_ORIGIN}${clean}${sep}${params.join('&')}`;
}

export async function fetchDwCourses(): Promise<DwCourseMeta[]> {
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
  const res = await fetch(
    `${DW_PROXY_ORIGIN}/__nicoduo__/api/course?path=${encodeURIComponent(coursePath)}`,
  );
  if (!res.ok) {
    throw new Error(COPY[locale].apiLoadError(res.status));
  }
  return (await res.json()) as DwCoursePayload;
}
