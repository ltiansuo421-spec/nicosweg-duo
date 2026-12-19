import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Palette,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { buildWrappedDwUrl, DW_PROXY_ORIGIN } from '../lib/dwApi';
import { COPY } from '../lib/i18n';
import type { AppLocale } from '../types/learning';

interface LiveDwViewerProps {
  locale: AppLocale;
  dwPath: string;
  initialTitle?: string;
  skinEnabled: boolean;
  showBackToPath?: boolean;
  onToggleSkin: () => void;
  onBackToPath?: () => void;
  onRouteChange: (info: { path: string; title: string; isExercise: boolean; isLesson: boolean }) => void;
  onEarnXp: (payload: { xp: number; path: string; title: string; lessonId?: string }) => void;
}

export const LiveDwViewer: React.FC<LiveDwViewerProps> = ({
  locale,
  dwPath,
  initialTitle,
  skinEnabled,
  showBackToPath = false,
  onToggleSkin,
  onBackToPath,
  onRouteChange,
  onEarnXp,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [liveTitle, setLiveTitle] = useState(initialTitle || 'DW Learn German');
  const [livePath, setLivePath] = useState(dwPath);
  const [pageMode, setPageMode] = useState<'course' | 'lesson' | 'exercise'>('lesson');
  const [loading, setLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);
  const t = COPY[locale].viewer;

  // Initial URL only changes when target path or manual reload changes; skin & locale toggle via postMessage without reload!
  const iframeSrc = useMemo(() => {
    const base = buildWrappedDwUrl(dwPath, skinEnabled, locale);
    if (reloadNonce === 0) return base;
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}_r=${reloadNonce}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dwPath, reloadNonce]);

  useEffect(() => {
    setLiveTitle(initialTitle || 'DW Learn German');
    setLivePath(dwPath);
    setLoading(true);
  }, [dwPath, initialTitle]);

  // Push live skin toggle into the embedded real DW page without reloading video/exercise state
  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'NICODUO_TOGGLE_SKIN', enabled: skinEnabled },
      '*',
    );
  }, [skinEnabled]);

  // Push live locale changes into the embedded bridge bar without reloading the page
  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'NICODUO_SET_LOCALE', locale },
      '*',
    );
  }, [locale]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== DW_PROXY_ORIGIN) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'NICODUO_ROUTE') {
        const path = String(data.path || dwPath);
        const title = String(data.title || initialTitle || 'DW Learn German');
        const isExercise = Boolean(data.isExercise);
        const isLesson = Boolean(data.isLesson);
        setLivePath(path);
        setLiveTitle(title);
        setPageMode(isExercise ? 'exercise' : isLesson ? 'lesson' : 'course');
        setLoading(false);
        onRouteChange({ path, title, isExercise, isLesson });
      } else if (data.type === 'NICODUO_EXERCISE_XP') {
        const xp = Number(data.xp || 10);
        const path = String(data.path || livePath);
        const title = String(data.title || liveTitle);
        const lessonMatch = path.match(/\/l-(\d+)/);
        onEarnXp({
          xp,
          path,
          title,
          lessonId: lessonMatch ? lessonMatch[1] : undefined,
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [dwPath, initialTitle, livePath, liveTitle, onRouteChange, onEarnXp]);

  const handleManualCheckIn = () => {
    const lessonMatch = livePath.match(/\/l-(\d+)/);
    onEarnXp({
      xp: 20,
      path: livePath,
      title: liveTitle,
      lessonId: lessonMatch ? lessonMatch[1] : undefined,
    });
  };

  const modeBadge =
    pageMode === 'exercise'
      ? { text: t.modeExercise, cls: 'bg-[#E9FAD9] text-[#46A302]' }
      : pageMode === 'lesson'
        ? { text: t.modeLesson, cls: 'bg-[#EAF7FE] text-[#1899D6]' }
        : { text: t.modeSite, cls: 'bg-[#FFF3D6] text-[#D97706]' };

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Slim Duolingo Shell Control Bar above live DW website */}
      <div className="flex items-center justify-between gap-2 border-b-2 border-[#EFEFEF] bg-white px-2.5 py-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {showBackToPath && onBackToPath ? (
            <button
              type="button"
              onClick={onBackToPath}
              className="duo-btn duo-btn-white flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#4B4B4B]"
              title={t.backToPathTitle}
              aria-label={t.backToPathAria}
            >
              <ArrowLeft className="h-4 w-4 stroke-[2.8]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                iframeRef.current?.contentWindow?.postMessage({ type: 'NICODUO_HISTORY_BACK' }, '*')
              }
              className="duo-btn duo-btn-white flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#4B4B4B]"
              title={t.goBackTitle}
              aria-label={t.goBackAria}
            >
              <ArrowLeft className="h-4 w-4 stroke-[2.8]" />
            </button>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className={`rounded-md px-1.5 py-0.5 text-[9px] font-black shrink-0 ${modeBadge.cls}`}>
                {modeBadge.text}
              </span>
              <span className="truncate text-xs font-black text-[#3C3C3C]">{liveTitle}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleSkin}
            className={`rounded-xl border-2 px-2 py-1 text-[10px] font-black flex items-center gap-1 transition ${
              skinEnabled
                ? 'border-[#58CC02] bg-[#F2FEE7] text-[#46A302]'
                : 'border-[#E5E5E5] bg-[#F7F7F7] text-[#777]'
            }`}
            title={t.toggleSkinTitle}
          >
            <Palette className="h-3 w-3" />
            {skinEnabled ? t.skinOn : t.skinOff}
          </button>

          <button
            type="button"
            onClick={handleManualCheckIn}
            className="rounded-xl bg-[#58CC02] px-2 py-1 text-[10px] font-black text-white flex items-center gap-0.5 hover:bg-[#46A302]"
            title={t.checkInTitle}
          >
            <CheckCircle2 className="h-3 w-3" />
            {t.checkInLabel}
          </button>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadNonce((n) => n + 1);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#888] hover:bg-[#F3F5F7]"
            title={t.refreshTitle}
            aria-label={t.refreshAria}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-[#1CB0F6]' : ''}`} />
          </button>

          <a
            href={`https://learngerman.dw.com${livePath.startsWith('/') ? livePath : `/${livePath}`}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#888] hover:bg-[#F3F5F7]"
            title={t.openExternalTitle}
            aria-label={t.openExternalAria}
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Real DW Learn German Live Embedded Frame */}
      <div className="relative flex-1 bg-[#FAFAFA]">
        {loading && (
          <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#BDE5FB] bg-white px-3.5 py-1.5 text-xs font-black text-[#1CB0F6] shadow-md">
              <Sparkles className="h-3.5 w-3.5 animate-pulse" />
              {t.loadingBanner}
            </div>
          </div>
        )}

        <iframe
          ref={iframeRef}
          src={iframeSrc}
          title="DW Learn German Live Wrapper"
          onLoad={() => setLoading(false)}
          className="h-full w-full border-0 bg-white"
          allow="autoplay; fullscreen; encrypted-media; microphone"
        />
      </div>
    </div>
  );
};
