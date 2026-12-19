import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  Clock,
  Flame,
  Play,
  Send,
  Shield,
  Smartphone,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import type { AppLocale, ReminderSettings, StreakUrgency, UserProgressState } from '../types/learning';
import {
  computeStreakUrgency,
  getRecentDateKeys,
  getWidgetCopy,
  isCompletedToday,
  urgencyToMascotMood,
} from '../lib/streak';
import { COPY, WEEKDAY_SHORT_LABELS } from '../lib/i18n';
import { MascotOwl } from './MascotOwl';

interface StreakWidgetStudioProps {
  locale: AppLocale;
  progress: UserProgressState;
  onUpdateReminder: (patch: Partial<ReminderSettings>) => void;
  onStartQuickLesson: () => void;
  onBuyFreeze: () => void;
  onToggleFreezeDemo: () => void;
}

type SimScenario = 'live' | 'daytime' | 'evening' | 'critical' | 'done' | 'frozen';

export const StreakWidgetStudio: React.FC<StreakWidgetStudioProps> = ({
  locale,
  progress,
  onUpdateReminder,
  onStartQuickLesson,
  onBuyFreeze,
  onToggleFreezeDemo,
}) => {
  const [scenario, setScenario] = useState<SimScenario>('live');
  const [notifyFeedback, setNotifyFeedback] = useState<string>('');
  const t = COPY[locale].widgetStudio;

  const realCompletedToday = isCompletedToday(progress);

  const simulated = useMemo(() => {
    const now = new Date();
    let urgency: StreakUrgency;
    let displayTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    let completed = realCompletedToday;

    if (scenario === 'live') {
      urgency = computeStreakUrgency({
        completedToday: realCompletedToday,
        currentHour: now.getHours(),
        reminderHour: progress.reminder.hour,
        freezeActive: Boolean(progress.freezeActiveDate),
        streakCount: progress.streakCount,
      });
    } else if (scenario === 'daytime') {
      urgency = 'reminder';
      displayTime = '14:20';
      completed = false;
    } else if (scenario === 'evening') {
      urgency = 'urgent';
      displayTime = '20:30';
      completed = false;
    } else if (scenario === 'critical') {
      urgency = 'critical';
      displayTime = '23:18';
      completed = false;
    } else if (scenario === 'frozen') {
      urgency = 'frozen';
      displayTime = '21:10';
      completed = false;
    } else {
      urgency = 'safe';
      displayTime = '19:45';
      completed = true;
    }

    return {
      urgency,
      mood: urgencyToMascotMood(urgency),
      copy: getWidgetCopy(urgency, Math.max(progress.streakCount, 4), locale),
      displayTime,
      completed,
    };
  }, [scenario, realCompletedToday, progress.reminder.hour, progress.freezeActiveDate, progress.streakCount, locale]);

  const last7Days = useMemo(() => {
    const keys = getRecentDateKeys(7);
    const labels = WEEKDAY_SHORT_LABELS[locale];
    return keys.map((key, index) => {
      const [y, m, d] = key.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const isToday = index === keys.length - 1;
      const done =
        progress.completedDates.includes(key) || (isToday && simulated.completed);
      return {
        key,
        label: labels[dt.getDay()],
        done,
        isToday,
      };
    });
  }, [progress.completedDates, simulated.completed, locale]);

  const themeSurface = useMemo(() => {
    if (simulated.urgency === 'critical') {
      return 'bg-gradient-to-br from-[#FF4B4B] via-[#FF6B2B] to-[#FF9600] text-white border-[#EA2B2B]';
    }
    if (simulated.urgency === 'frozen') {
      return 'bg-gradient-to-br from-[#1CB0F6] to-[#0E7CC1] text-white border-[#1899D6]';
    }
    if (progress.reminder.widgetTheme === 'dark') {
      return 'bg-[#1D2430] text-white border-[#313B4D]';
    }
    if (progress.reminder.widgetTheme === 'sunset') {
      return 'bg-gradient-to-br from-[#FFF1D6] via-[#FFE0B5] to-[#FFD29D] text-[#3C2810] border-[#F6B96D]';
    }
    return 'bg-white text-[#3C3C3C] border-[#E5E5E5]';
  }, [simulated.urgency, progress.reminder.widgetTheme]);

  const isDarkWidget =
    simulated.urgency === 'critical' ||
    simulated.urgency === 'frozen' ||
    progress.reminder.widgetTheme === 'dark';

  const handleSendTestNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifyFeedback(t.notifUnsupported);
      return;
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }

    if (permission === 'granted') {
      new Notification(`🔥 ${simulated.copy.headline}`, {
        body: `${simulated.copy.subline}${t.notifBodySuffix}`,
        icon: '/icon.svg',
      });
      setNotifyFeedback(t.notifSent);
    } else {
      setNotifyFeedback(t.notifDenied);
    }
  };

  const dailyPct = Math.min(
    100,
    Math.round(((simulated.completed ? Math.max(progress.dailyXp, progress.dailyGoalXp) : progress.dailyXp) / progress.dailyGoalXp) * 100),
  );

  return (
    <div className="px-4 pb-28 pt-3 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black text-[#3C3C3C]">{t.heading}</h2>
          <p className="text-xs font-semibold text-[#777]">{t.subheading}</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3D6] px-2.5 py-1 text-xs font-black text-[#E58000] shrink-0">
          <Flame className="h-3.5 w-3.5 fill-[#FF9600]" />
          {t.streakBadge(progress.streakCount)}
        </span>
      </div>

      {/* Size & Theme Pills */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex rounded-xl bg-[#EFEFEF] p-1">
          {(
            [
              { id: '2x2', label: t.size2x2 },
              { id: '4x2', label: t.size4x2 },
              { id: 'lock', label: t.sizeLock },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onUpdateReminder({ widgetSize: item.id })}
              className={`rounded-lg px-2.5 py-1 text-xs font-black transition ${
                progress.reminder.widgetSize === item.id
                  ? 'bg-white text-[#3C3C3C] shadow-xs'
                  : 'text-[#777]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'classic', dot: 'bg-white border-[#58CC02]' },
              { id: 'dark', dot: 'bg-[#1D2430] border-[#4A5568]' },
              { id: 'sunset', dot: 'bg-[#FFB347] border-[#E58000]' },
            ] as const
          ).map((th) => (
            <button
              key={th.id}
              type="button"
              onClick={() => onUpdateReminder({ widgetTheme: th.id })}
              className={`h-6 w-6 rounded-full border-2 transition ${th.dot} ${
                progress.reminder.widgetTheme === th.id ? 'ring-2 ring-[#1CB0F6] scale-110' : ''
              }`}
              title={t.themeSwitchTitle(th.id)}
              aria-label={t.themeSwitchAria(th.id)}
            />
          ))}
        </div>
      </div>

      {/* Simulated Phone Home / Lock Screen Wallpaper Canvas */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#162238] via-[#263B5E] to-[#1C4D46] p-4 shadow-lg">
        {/* Decorative ambient glow */}
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#58CC02]/25 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-10 -left-8 h-32 w-32 rounded-full bg-[#FF9600]/25 blur-2xl" />

        {/* Fake Phone Status Bar */}
        <div className="relative mb-3 flex items-center justify-between text-[11px] font-extrabold text-white/85">
          <span>{simulated.displayTime}</span>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">
            {progress.reminder.widgetSize === 'lock' ? t.lockPreviewBadge : t.homePreviewBadge}
          </span>
          <span>5G 92%</span>
        </div>

        {/* Rendered Widget by Size */}
        <div className="relative flex justify-center py-2">
          {progress.reminder.widgetSize === '2x2' && (
            <button
              type="button"
              onClick={onStartQuickLesson}
              className={`w-[186px] h-[186px] rounded-[28px] border-2 p-3.5 text-left shadow-xl flex flex-col justify-between transition hover:scale-[1.02] active:scale-[0.98] ${themeSurface}`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1 text-2xl font-black leading-none tabular-nums">
                    <Flame
                      className={`h-6 w-6 ${
                        simulated.urgency === 'frozen'
                          ? 'text-white fill-white/40'
                          : 'text-[#FF9600] fill-[#FF9600] animate-flame'
                      }`}
                    />
                    <span>{progress.streakCount}</span>
                  </div>
                  <div className={`mt-1 text-[10px] font-black uppercase ${isDarkWidget ? 'text-white/80' : 'text-[#888]'}`}>
                    {simulated.copy.badge}
                  </div>
                </div>
                <span className="rounded-lg bg-black/10 px-1.5 py-0.5 text-[10px] font-black">
                  DE
                </span>
              </div>

              <div className="flex items-end justify-between gap-1">
                <div className="text-xs font-black leading-tight line-clamp-2">
                  {simulated.copy.headline}
                </div>
                <MascotOwl mood={simulated.mood} size={62} className="shrink-0 -mr-1 -mb-1" />
              </div>
            </button>
          )}

          {progress.reminder.widgetSize === '4x2' && (
            <div
              className={`w-full rounded-[26px] border-2 p-4 shadow-xl transition ${themeSurface}`}
            >
              <div className="flex items-center gap-3">
                <MascotOwl mood={simulated.mood} size={74} className="shrink-0 animate-float-slow" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-black ${
                        isDarkWidget
                          ? 'bg-white/20 text-white'
                          : 'bg-[#FFF3D6] text-[#D97706]'
                      }`}
                    >
                      {simulated.urgency === 'frozen' ? (
                        <Snowflake className="h-3 w-3 shrink-0" />
                      ) : (
                        <Flame className="h-3 w-3 shrink-0 fill-current" />
                      )}
                      {simulated.copy.badge}
                    </span>
                    <span className={`whitespace-nowrap text-[11px] font-black tabular-nums ${isDarkWidget ? 'text-white/85' : 'text-[#58CC02]'}`}>
                      {t.dailyGoalPct(dailyPct)}
                    </span>
                  </div>
                  <h3 className="mt-1 text-base font-black leading-tight">
                    {simulated.copy.headline}
                  </h3>
                  <p className={`mt-0.5 text-[11px] font-bold leading-snug ${isDarkWidget ? 'text-white/85' : 'text-[#777]'}`}>
                    {simulated.copy.subline}
                  </p>
                </div>
              </div>

              {/* 7-Day Streak Flame Dots + Quick CTA */}
              <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-current/10">
                <div className="flex items-center gap-1.5">
                  {last7Days.map((day) => (
                    <div key={day.key} className="flex flex-col items-center gap-0.5">
                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ${
                          day.done
                            ? 'bg-[#FF9600] text-white'
                            : day.isToday
                              ? 'border-2 border-dashed border-current/50'
                              : 'bg-black/10 opacity-50'
                        }`}
                      >
                        {day.done ? <Check className="h-3 w-3 stroke-[3]" /> : ''}
                      </div>
                      <span className="text-[9px] font-bold opacity-75">{day.label}</span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onStartQuickLesson}
                  className={`duo-btn rounded-xl px-3 py-1.5 text-[11px] font-black flex items-center gap-1 shrink-0 ${
                    simulated.urgency === 'critical'
                      ? 'bg-white text-[#EA2B2B] shadow-[0_3px_0_rgba(0,0,0,0.18)]'
                      : 'duo-btn-green'
                  }`}
                >
                  <Play className="h-3 w-3 fill-current" />
                  {simulated.copy.cta}
                </button>
              </div>
            </div>
          )}

          {progress.reminder.widgetSize === 'lock' && (
            <div className="w-full space-y-3 py-3 text-center">
              <div className="text-4xl font-black tracking-tight text-white">
                {simulated.displayTime}
              </div>
              <button
                type="button"
                onClick={onStartQuickLesson}
                className="mx-auto flex w-full max-w-[310px] items-center gap-3 rounded-2xl border border-white/25 bg-white/15 backdrop-blur-md px-3.5 py-2.5 text-left text-white shadow-lg"
              >
                <MascotOwl mood={simulated.mood} size={44} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-[11px] font-black">
                    <span className="inline-flex items-center gap-1 text-[#FFD166]">
                      <Flame className="h-3.5 w-3.5 fill-[#FF9600] text-[#FF9600]" />
                      {t.lockStreakLabel(progress.streakCount)}
                    </span>
                    <span className="text-[10px] text-white/75">{simulated.copy.badge}</span>
                  </div>
                  <div className="mt-0.5 truncate text-xs font-bold text-white/95">
                    {simulated.copy.headline}
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Fake Home App Dock */}
        {progress.reminder.widgetSize !== 'lock' && (
          <div className="mt-3 flex justify-center gap-5 opacity-75">
            {['bg-[#58CC02]', 'bg-[#1CB0F6]', 'bg-[#FF9600]', 'bg-[#CE82FF]'].map((c, i) => (
              <div key={i} className={`h-9 w-9 rounded-xl ${c}/80 border border-white/20`} />
            ))}
          </div>
        )}
      </div>

      {/* Emotional State Simulator (Duolingo Iconic Feature!) */}
      <div className="duo-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#3C3C3C]">
            <Sparkles className="h-4 w-4 text-[#FF9600]" />
            {t.simulatorTitle}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'live', label: t.scenarios.live },
              { id: 'daytime', label: t.scenarios.daytime },
              { id: 'evening', label: t.scenarios.evening },
              { id: 'critical', label: t.scenarios.critical },
              { id: 'done', label: t.scenarios.done },
              { id: 'frozen', label: t.scenarios.frozen },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScenario(item.id)}
              className={`rounded-xl border-2 px-2 py-1.5 text-[11px] font-black transition ${
                scenario === item.id
                  ? 'border-[#1CB0F6] bg-[#EAF7FE] text-[#1899D6]'
                  : 'border-[#EFEFEF] bg-[#FAFAFA] text-[#666] hover:border-[#D5D5D5]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daily Reminder Scheduler + Real Browser Push Notification */}
      <div className="duo-card p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF3D6] text-[#FF9600]">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-black text-[#3C3C3C]">{t.dailyReminderTitle}</div>
              <div className="text-[11px] font-semibold text-[#888]">
                {t.dailyReminderDesc}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onUpdateReminder({ enabled: !progress.reminder.enabled })}
            className={`relative h-7 w-12 rounded-full transition shrink-0 ${
              progress.reminder.enabled ? 'bg-[#58CC02]' : 'bg-[#D8D8D8]'
            }`}
            aria-label={t.toggleReminderAria}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                progress.reminder.enabled ? 'left-6' : 'left-1'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="rounded-xl border-2 border-[#EFEFEF] bg-[#FAFAFA] px-3 py-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#555]">
              <Clock className="h-4 w-4 text-[#1CB0F6]" />
              {t.reminderTimeLabel}
            </span>
            <input
              type="time"
              value={`${String(progress.reminder.hour).padStart(2, '0')}:${String(progress.reminder.minute).padStart(2, '0')}`}
              onChange={(e) => {
                const [h, m] = e.target.value.split(':').map(Number);
                if (!Number.isNaN(h) && !Number.isNaN(m)) {
                  onUpdateReminder({ hour: h, minute: m });
                }
              }}
              className="bg-transparent text-xs font-black text-[#3C3C3C] outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() =>
              onUpdateReminder({ eveningNagEnabled: !progress.reminder.eveningNagEnabled })
            }
            className={`rounded-xl border-2 px-3 py-2 text-left text-xs font-extrabold flex items-center justify-between ${
              progress.reminder.eveningNagEnabled
                ? 'border-[#FFC800] bg-[#FFFBEB] text-[#B45309]'
                : 'border-[#EFEFEF] bg-[#FAFAFA] text-[#888]'
            }`}
          >
            <span>{t.eveningNagLabel}</span>
            <span>{progress.reminder.eveningNagEnabled ? t.on : t.off}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleSendTestNotification}
          className="duo-btn duo-btn-blue w-full rounded-xl py-2.5 text-xs font-black flex items-center justify-center gap-1.5"
        >
          <Send className="h-3.5 w-3.5" />
          {t.sendTestNotif}
        </button>

        {notifyFeedback && (
          <div className="rounded-xl bg-[#F3F5F7] px-3 py-2 text-[11px] font-bold text-[#555]">
            {notifyFeedback}
          </div>
        )}
      </div>

      {/* Streak Freeze Shield + Native Android Widget Card */}
      <div className="duo-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF7FE] text-[#1CB0F6]">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-black text-[#3C3C3C]">
                {t.freezeTitle(progress.streakFreezes)}
              </div>
              <div className="text-[11px] font-semibold text-[#888]">
                {t.freezeDesc}
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onBuyFreeze}
            disabled={progress.gems < 100}
            className={`duo-btn flex-1 rounded-xl py-2 text-xs font-black ${
              progress.gems >= 100
                ? 'duo-btn-white text-[#1CB0F6]'
                : 'bg-[#EFEFEF] text-[#AAA] cursor-not-allowed'
            }`}
          >
            {t.buyFreezeBtn}
          </button>
          <button
            type="button"
            onClick={onToggleFreezeDemo}
            className="duo-btn duo-btn-white flex-1 rounded-xl py-2 text-xs font-black text-[#4B4B4B]"
          >
            {progress.freezeActiveDate ? t.disableTodayFreeze : t.enableTodayFreeze}
          </button>
        </div>
      </div>

      {/* Mobile Installation & Native Android Widget Info */}
      <div className="rounded-2xl border-2 border-[#DCEFD0] bg-[#F4FDE8] p-3.5 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-black text-[#46A302]">
          <Smartphone className="h-4 w-4" />
          {t.installTitle}
        </div>
        <p className="text-[11px] font-semibold text-[#4B6B33] leading-relaxed">
          {t.installPwaPrefix}
          <strong>{t.installPwaStrong}</strong>
          {t.installPwaRest}
          <br />
          {t.installAndroidPrefix}
          <strong>{t.installAndroidStrong}</strong>
          {t.installAndroidPart1}
          <code className="rounded bg-white/80 px-1">capacitor.config.ts</code>
          {t.installAndroidPart2}
          <code className="rounded bg-white/80 px-1">android-widget/</code>
          {t.installAndroidPart3}
          <code className="rounded bg-white/80 px-1">npm run cap:sync</code>
          {t.installAndroidPart4}
        </p>
        <div className="flex items-center gap-1 text-[10px] font-bold text-[#58A700]">
          <Bell className="h-3 w-3 shrink-0" />
          <span>{t.installFooter}</span>
        </div>
      </div>
    </div>
  );
};
