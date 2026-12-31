import React, { useMemo, useState } from 'react';
import { Bell, Check, Clock, Flame, Play, Shield } from 'lucide-react';
import type { AppLocale, ReminderSettings, UserProgressState } from '../types/learning';
import {
  computeStreakUrgency,
  getRecentDateKeys,
  getWidgetCopy,
  isCompletedToday,
  urgencyToMascotMood,
} from '../lib/streak';
import { COPY, WEEKDAY_LABELS } from '../lib/i18n';
import { MascotOwl } from './MascotOwl';

interface StreakWidgetStudioProps {
  locale: AppLocale;
  progress: UserProgressState;
  onUpdateReminder: (patch: Partial<ReminderSettings>) => void;
  onStartQuickLesson: () => void;
  onToggleFreezeDemo: () => void;
}

export const StreakWidgetStudio: React.FC<StreakWidgetStudioProps> = ({
  locale,
  progress,
  onUpdateReminder,
  onStartQuickLesson,
  onToggleFreezeDemo,
}) => {
  const [notifyFeedback, setNotifyFeedback] = useState('');
  const completedToday = isCompletedToday(progress);
  const t = COPY[locale].streakStudio;

  const urgency = computeStreakUrgency({
    completedToday,
    currentHour: new Date().getHours(),
    reminderHour: progress.reminder.hour,
    freezeActive: Boolean(progress.freezeActiveDate),
    streakCount: progress.streakCount,
  });
  const mood = urgencyToMascotMood(urgency);
  const copy = getWidgetCopy(urgency, progress.streakCount, locale);

  const last7Days = useMemo(() => {
    const labels = WEEKDAY_LABELS[locale];
    return getRecentDateKeys(7).map((key) => {
      const [y, m, d] = key.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      return {
        key,
        label: labels[dt.getDay()],
        done: progress.completedDates.includes(key),
      };
    });
  }, [progress.completedDates, locale]);

  const handleTestNotify = async () => {
    const nativeDw = (window as unknown as {
      NicoDuoNativeDw?: { sendTestNotification?: (streakCount: number) => void };
    }).NicoDuoNativeDw;
    if (nativeDw?.sendTestNotification) {
      nativeDw.sendTestNotification(progress.streakCount);
      setNotifyFeedback(t.androidNotifSent);
      return;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifyFeedback(t.browserNotifUnsupported);
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification(`🔥 ${copy.headline}`, {
        body: copy.subline,
        icon: '/icon.svg',
      });
      setNotifyFeedback(t.browserNotifSent);
    } else {
      setNotifyFeedback(t.browserNotifDenied);
    }
  };

  return (
    <div className="px-4 pb-24 pt-4 space-y-5">
      {/* Clean Streak Hero */}
      <div className="duo-card p-5 bg-gradient-to-b from-[#FFF8E6] to-white border-[#FFE0A3] text-center">
        <div className="flex items-center justify-center gap-3">
          <MascotOwl mood={mood} size={74} className="animate-float-slow" />
          <div className="text-left">
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-black text-[#FF9600] tabular-nums">
                {progress.streakCount}
              </span>
              <span className="text-base font-black text-[#FF9600]">{t.daysStreakSuffix}</span>
            </div>
            <div className="mt-0.5 text-xs font-bold text-[#8A8A8A]">
              {completedToday ? t.completedTodayDesc : t.todoTodayDesc}
            </div>
          </div>
        </div>

        {/* 7-Day Flame Strip */}
        <div className="mt-5 grid grid-cols-7 gap-1.5">
          {last7Days.map((day) => (
            <div key={day.key} className="flex flex-col items-center gap-1">
              <span className="text-[11px] font-bold text-[#999]">{day.label}</span>
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${
                  day.done
                    ? 'border-[#FF9600] bg-[#FF9600] text-white'
                    : 'border-[#E5E5E5] bg-[#F7F7F7] text-[#CCC]'
                }`}
              >
                {day.done ? <Check className="h-4 w-4 stroke-[3]" /> : ''}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Home Screen Widget Preview */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-sm font-black text-[#3C3C3C]">{t.widgetSectionTitle}</span>
          <div className="flex rounded-xl bg-[#EFEFEF] p-0.5">
            {(['2x2', '4x2'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdateReminder({ widgetSize: sz })}
                className={`rounded-lg px-2.5 py-0.5 text-[11px] font-black ${
                  progress.reminder.widgetSize === sz
                    ? 'bg-white text-[#3C3C3C] shadow-xs'
                    : 'text-[#888]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-[#1C2A44] to-[#23474A] p-4 flex justify-center">
          {progress.reminder.widgetSize === '2x2' ? (
            <button
              type="button"
              onClick={onStartQuickLesson}
              className="w-[176px] h-[176px] rounded-[26px] bg-[#58CC02] border-b-4 border-[#46A302] p-3.5 text-left text-white flex flex-col justify-between shadow-lg"
            >
              <div className="flex items-center gap-1 text-2xl font-black">
                <Flame className="h-6 w-6 fill-[#FFC800] text-[#FFC800]" />
                <span>{progress.streakCount}</span>
              </div>
              <div className="flex items-end justify-between">
                <span className="text-xs font-black leading-tight">{copy.headline}</span>
                <MascotOwl mood={mood} size={56} className="shrink-0 -mr-1 -mb-1" />
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartQuickLesson}
              className={`w-full rounded-[24px] border-b-4 p-4 text-left text-white flex items-center gap-3 shadow-lg ${
                urgency === 'critical'
                  ? 'bg-[#FF4B4B] border-[#CC2020]'
                  : urgency === 'urgent'
                    ? 'bg-[#FF9600] border-[#D97706]'
                    : urgency === 'frozen'
                      ? 'bg-[#1CB0F6] border-[#1584BC]'
                      : 'bg-[#58CC02] border-[#46A302]'
              }`}
            >
              <MascotOwl mood={mood} size={64} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-black text-white/85">{copy.badge}</div>
                <div className="mt-0.5 text-base font-black leading-snug">{copy.headline}</div>
                <div className="mt-1 inline-flex items-center gap-1 rounded-lg bg-black/15 px-2 py-0.5 text-[11px] font-black">
                  <Play className="h-3 w-3 fill-white" />
                  {copy.cta}
                </div>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Minimal Reminder & Shield Controls */}
      <div className="duo-card divide-y-2 divide-[#F2F2F2]">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-2.5">
            <Clock className="h-5 w-5 text-[#1CB0F6]" />
            <span className="text-sm font-black text-[#3C3C3C]">{t.reminderTimeLabel}</span>
          </div>
          <input
            type="time"
            value={`${String(progress.reminder.hour).padStart(2, '0')}:${String(progress.reminder.minute).padStart(2, '0')}`}
            onChange={(e) => {
              const [h, m] = e.target.value.split(':').map(Number);
              if (!Number.isNaN(h) && !Number.isNaN(m)) {
                onUpdateReminder({ hour: h, minute: m, enabled: true });
              }
            }}
            className="rounded-xl border-2 border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-1 text-xs font-black text-[#3C3C3C] outline-none"
          />
        </div>

        <button
          type="button"
          onClick={onToggleFreezeDemo}
          className="flex w-full items-center justify-between p-4 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-[#1CB0F6]" />
            <div>
              <div className="text-sm font-black text-[#3C3C3C]">{t.freezeTitle}</div>
              <div className="text-[11px] font-bold text-[#888]">
                {t.freezeDesc(progress.streakFreezes)}
              </div>
            </div>
          </div>
          <span
            className={`rounded-xl px-2.5 py-1 text-xs font-black ${
              progress.freezeActiveDate
                ? 'bg-[#EAF7FE] text-[#1899D6]'
                : 'bg-[#F3F5F7] text-[#777]'
            }`}
          >
            {progress.freezeActiveDate ? t.freezeActive : t.freezeInactive}
          </span>
        </button>

        <div className="p-4 space-y-2">
          <button
            type="button"
            onClick={handleTestNotify}
            className="duo-btn duo-btn-blue w-full rounded-2xl py-3 text-sm font-black flex items-center justify-center gap-1.5"
          >
            <Bell className="h-4 w-4" />
            {t.testNotifyBtn}
          </button>
          {notifyFeedback && (
            <div className="text-center text-xs font-bold text-[#777]">{notifyFeedback}</div>
          )}
        </div>
      </div>
    </div>
  );
};
