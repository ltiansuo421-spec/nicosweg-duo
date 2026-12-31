import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  CheckCircle2,
  Film,
  Flame,
  Heart,
  Loader2,
  Subtitles,
  Turtle,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import type { AppLocale, DwLessonDetailPayload, DwQuestionCard, DwVideo } from '../types/learning';
import { getProxiedVttUrl } from '../lib/dwApi';
import { gradeQuestion } from '../lib/exerciseGrader';
import { COPY, localizeParserFallbackText } from '../lib/i18n';
import { playFeedbackTone, speakGerman } from '../lib/speech';
import { MascotOwl } from './MascotOwl';

interface RealLessonPlayerProps {
  locale: AppLocale;
  lessonTitle: string;
  lessonData: DwLessonDetailPayload | null;
  loading: boolean;
  error: string;
  hearts: number;
  streakCount: number;
  willIgniteStreakToday: boolean;
  onLoseHeart: () => void;
  onRefillHearts: () => void;
  onComplete: (result: { xpEarned: number; accuracy: number; mistakes: number }) => void;
  onClose: () => void;
  onRetry: () => void;
}

const GERMAN_SPECIAL_CHARS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'];

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const copy = [...arr];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Reusable Inline DW Video Player rendered directly on every Video Question Card!
 */
const InlineDwVideo: React.FC<{ video: DwVideo; locale: AppLocale }> = ({ video, locale }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const t = COPY[locale].player;
  const vttSrc = useMemo(
    () => (video.subtitleUrl ? getProxiedVttUrl(video.subtitleUrl) : null),
    [video.subtitleUrl],
  );

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !video.hlsUrl) return;
    let hls: Hls | null = null;

    if (el.canPlayType('application/vnd.apple.mpegurl')) {
      el.src = video.hlsUrl;
    } else if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.loadSource(video.hlsUrl);
      hls.attachMedia(el);
    }

    return () => {
      if (hls) hls.destroy();
    };
  }, [video.hlsUrl]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !el.textTracks || el.textTracks.length === 0) return;
    el.textTracks[0].mode = showSubtitles ? 'showing' : 'hidden';
  }, [showSubtitles, vttSrc]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1 rounded-lg bg-[#E9FAD9] px-2.5 py-0.5 text-[11px] font-black text-[#46A302]">
          <Film className="h-3.5 w-3.5" />
          {t.videoTag} {video.duration ? `· ${video.duration}` : ''}
        </span>
        {vttSrc && (
          <button
            type="button"
            onClick={() => setShowSubtitles((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-black transition ${
              showSubtitles
                ? 'border-[#1CB0F6] bg-[#EAF7FE] text-[#1899D6]'
                : 'border-[#E5E5E5] bg-white text-[#888]'
            }`}
          >
            <Subtitles className="h-3.5 w-3.5" />
            {showSubtitles ? t.subtitlesOn : t.subtitlesOff}
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border-2 border-[#E5E5E5] bg-black shadow-[0_4px_0_#E5E5E5]">
        <video
          ref={videoRef}
          controls
          playsInline
          poster={video.posterUrl || undefined}
          className="aspect-video w-full bg-black"
          crossOrigin="anonymous"
        >
          {vttSrc && (
            <track
              kind="subtitles"
              srcLang="de"
              label="Deutsch"
              src={vttSrc}
              default
            />
          )}
        </video>
      </div>
    </div>
  );
};

export const RealLessonPlayer: React.FC<RealLessonPlayerProps> = ({
  locale,
  lessonTitle,
  lessonData,
  loading,
  error,
  hearts,
  streakCount,
  willIgniteStreakToday,
  onLoseHeart,
  onRefillHearts,
  onComplete,
  onClose,
  onRetry,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const t = COPY[locale].player;

  const [queue, setQueue] = useState<DwQuestionCard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [finished, setFinished] = useState(false);

  // Per-question interaction states
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [blankValues, setBlankValues] = useState<string[]>([]);
  const [blankChipIndices, setBlankChipIndices] = useState<(number | null)[]>([]);
  const [activeBlankIdx, setActiveBlankIdx] = useState<number>(0);
  const [sortedIds, setSortedIds] = useState<string[]>([]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPairFlash, setWrongPairFlash] = useState<string | null>(null);
  const [dictationText, setDictationText] = useState('');

  const [status, setStatus] = useState<'answering' | 'correct' | 'wrong'>('answering');
  const [correctSummary, setCorrectSummary] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [shakeHeart, setShakeHeart] = useState(false);

  useEffect(() => {
    if (!lessonData) return;
    setQueue(lessonData.questions);
    setCurrentIndex(0);
    setAttempts(0);
    setMistakes(0);
    setFinished(lessonData.questions.length === 0);
  }, [lessonData]);

  const currentQ = queue[currentIndex];

  useEffect(() => {
    setSelectedIds([]);
    setSortedIds([]);
    setSelectedLeftId(null);
    setMatchedIds([]);
    setWrongPairFlash(null);
    setDictationText('');
    setStatus('answering');
    setCorrectSummary('');
    setActiveBlankIdx(0);
    if (currentQ?.kind === 'cloze') {
      setBlankValues(currentQ.blanks.map(() => ''));
      setBlankChipIndices(currentQ.blanks.map(() => null));
    } else {
      setBlankValues([]);
      setBlankChipIndices([]);
    }
  }, [currentIndex, currentQ?.id]);

  const playAudio = (audioUrl?: string | null, fallbackText?: string, rate = 1.0) => {
    if (audioUrl) {
      try {
        audioRef.current?.pause();
        const audio = new Audio(audioUrl);
        audio.playbackRate = rate;
        audioRef.current = audio;
        void audio.play().catch(() => {
          if (fallbackText) speakGerman(fallbackText, rate);
        });
        return;
      } catch {
        // Fallback to browser German TTS
      }
    }
    if (fallbackText) speakGerman(fallbackText, rate);
  };

  const shuffledClozeBank = useMemo(() => {
    if (!currentQ || currentQ.kind !== 'cloze') return [];
    return deterministicShuffle(
      currentQ.wordBank.map((word, idx) => ({ idx, word })),
      currentQ.id,
    );
  }, [currentQ]);

  const shuffledSortItems = useMemo(() => {
    if (!currentQ || currentQ.kind !== 'sorting') return [];
    return deterministicShuffle(currentQ.items, currentQ.id);
  }, [currentQ]);

  const shuffledMatchRight = useMemo(() => {
    if (!currentQ || currentQ.kind !== 'matching') return [];
    return deterministicShuffle(currentQ.pairs, `${currentQ.id}-r`);
  }, [currentQ]);

  const totalSteps = Math.max(1, queue.length);
  const completedSteps = finished ? totalSteps : currentIndex + (status === 'correct' ? 1 : 0);
  const progressPct = Math.round((completedSteps / totalSteps) * 100);

  const canCheck = useMemo(() => {
    if (!currentQ || status !== 'answering') return false;
    switch (currentQ.kind) {
      case 'image-choice':
      case 'text-choice':
        return selectedIds.length > 0;
      case 'cloze':
        return (
          blankValues.length === currentQ.blanks.length &&
          blankValues.every((v) => v.trim().length > 0)
        );
      case 'sorting':
        return sortedIds.length === currentQ.items.length;
      case 'matching':
        return matchedIds.length === currentQ.pairs.length;
      case 'dictation':
        return dictationText.trim().length > 0;
      case 'repeat':
        return true;
      default:
        return false;
    }
  }, [currentQ, status, selectedIds, blankValues, sortedIds, matchedIds, dictationText]);

  const handleCheck = () => {
    if (!currentQ || !canCheck) return;
    const result = gradeQuestion(
      currentQ,
      {
        selectedIds,
        blankValues,
        sortedIds,
        matchedIds,
        dictationText,
      },
      locale,
    );
    setCorrectSummary(result.correctSummary);

    if (currentQ.kind === 'repeat') {
      playFeedbackTone('correct');
      setStatus('correct');
      return;
    }

    setAttempts((a) => a + 1);
    if (result.isCorrect) {
      setStatus('correct');
      playFeedbackTone('correct');
    } else {
      setStatus('wrong');
      setMistakes((m) => m + 1);
      setShakeHeart(true);
      setTimeout(() => setShakeHeart(false), 380);
      playFeedbackTone('wrong');
      onLoseHeart();
      setQueue((prev) => {
        const alreadyQueued = prev.slice(currentIndex + 1).some((q) => q.id === currentQ.id);
        return alreadyQueued ? prev : [...prev, currentQ];
      });
    }
  };

  const handleContinue = () => {
    if (currentIndex + 1 >= queue.length) {
      playFeedbackTone('complete');
      setFinished(true);
      return;
    }
    setCurrentIndex((i) => i + 1);
  };

  const handlePickClozeChip = (chipIdx: number, word: string) => {
    if (status !== 'answering' || currentQ?.kind !== 'cloze') return;
    if (blankChipIndices.includes(chipIdx)) return;

    // Place into active blank if empty, otherwise first empty blank
    let targetSlot = activeBlankIdx;
    if (targetSlot < 0 || targetSlot >= blankValues.length || blankValues[targetSlot]) {
      targetSlot = blankValues.findIndex((v) => !v);
    }
    if (targetSlot === -1) return;

    const nextVals = [...blankValues];
    const nextChips = [...blankChipIndices];
    nextVals[targetSlot] = word;
    nextChips[targetSlot] = chipIdx;
    setBlankValues(nextVals);
    setBlankChipIndices(nextChips);
    const nextEmpty = nextVals.findIndex((v) => !v);
    if (nextEmpty !== -1) setActiveBlankIdx(nextEmpty);
    speakGerman(word, 0.96);
  };

  const handleClearClozeSlot = (slotIdx: number) => {
    if (status !== 'answering') return;
    const nextVals = [...blankValues];
    const nextChips = [...blankChipIndices];
    nextVals[slotIdx] = '';
    nextChips[slotIdx] = null;
    setBlankValues(nextVals);
    setBlankChipIndices(nextChips);
    setActiveBlankIdx(slotIdx);
  };

  const handleInsertGermanChar = (ch: string) => {
    if (status !== 'answering') return;
    if (currentQ?.kind === 'dictation') {
      setDictationText((t) => t + ch);
    } else if (currentQ?.kind === 'cloze' && currentQ.mode === 'typing') {
      const idx = Math.min(Math.max(activeBlankIdx, 0), blankValues.length - 1);
      setBlankValues((prev) => prev.map((v, i) => (i === idx ? v + ch : v)));
    }
  };

  const handleMatchRightTap = (rightPairId: string) => {
    if (!selectedLeftId || matchedIds.includes(rightPairId)) return;
    if (selectedLeftId === rightPairId) {
      setMatchedIds((prev) => [...prev, rightPairId]);
      setSelectedLeftId(null);
      playFeedbackTone('correct');
    } else {
      setWrongPairFlash(rightPairId);
      playFeedbackTone('wrong');
      setTimeout(() => {
        setWrongPairFlash(null);
        setSelectedLeftId(null);
      }, 420);
    }
  };

  if (loading) {
    return (
      <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white px-6 text-center">
        <MascotOwl mood="happy" size={88} className="animate-float-slow" />
        <Loader2 className="mt-4 h-7 w-7 animate-spin text-[#58CC02]" />
        <p className="mt-3 text-base font-black text-[#3C3C3C]">{lessonTitle}</p>
        <p className="mt-1 text-xs font-bold text-[#8A8A8A]">
          {t.loadingDesc}
        </p>
      </div>
    );
  }

  if (error || !lessonData) {
    return (
      <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white px-6 text-center">
        <MascotOwl mood="pleading" size={88} />
        <h3 className="mt-4 text-lg font-black text-[#3C3C3C]">{t.errorTitle}</h3>
        <p className="mt-1 text-xs font-bold text-[#888]">{error || t.errorFallback}</p>
        <div className="mt-6 flex gap-3 w-full max-w-[260px]">
          <button
            type="button"
            onClick={onClose}
            className="duo-btn duo-btn-white flex-1 rounded-2xl py-3 text-sm font-black"
          >
            {t.back}
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="duo-btn duo-btn-green flex-1 rounded-2xl py-3 text-sm font-black"
          >
            {t.retry}
          </button>
        </div>
      </div>
    );
  }

  if (hearts <= 0 && !finished) {
    return (
      <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white px-6 text-center">
        <MascotOwl mood="pleading" size={102} className="animate-float-slow" />
        <h2 className="mt-4 text-2xl font-black text-[#3C3C3C]">{t.outOfHeartsTitle}</h2>
        <p className="mt-2 text-sm font-bold text-[#777]">{t.outOfHeartsDesc}</p>
        <div className="mt-6 flex flex-col gap-3 w-full max-w-[260px]">
          <button
            type="button"
            onClick={onRefillHearts}
            className="duo-btn duo-btn-green w-full rounded-2xl py-3.5 text-sm font-black"
          >
            {t.refillHearts}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="duo-btn duo-btn-white w-full rounded-2xl py-3 text-sm font-extrabold"
          >
            {t.backToMap}
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const accuracy = Math.max(
      50,
      Math.round((Math.max(attempts - mistakes, 0) / Math.max(attempts, 1)) * 100),
    );
    const totalXp = mistakes === 0 ? 25 : 20;
    const nextStreak = willIgniteStreakToday ? streakCount + 1 : Math.max(1, streakCount);

    return (
      <div className="absolute inset-0 z-50 flex flex-col bg-white">
        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          <MascotOwl mood="proud" size={116} className="animate-float-slow" />
          <h2 className="mt-4 text-2xl font-black text-[#58CC02]">
            {mistakes === 0 ? t.perfectTitle : t.completeTitle}
          </h2>
          <p className="mt-1.5 text-sm font-bold text-[#777]">
            {willIgniteStreakToday
              ? t.streakIgnitedDesc(nextStreak)
              : t.lessonFinishedDesc(lessonData.title)}
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3 w-full">
            <div className="rounded-2xl border-2 border-[#FFC800] bg-[#FFFBEB] p-3">
              <div className="text-[11px] font-black text-[#B45309]">{t.xpLabel}</div>
              <div className="mt-1 flex items-center justify-center gap-1 text-lg font-black text-[#FF9600]">
                <Zap className="h-4 w-4 fill-[#FF9600]" />+{totalXp}
              </div>
            </div>
            <div className="rounded-2xl border-2 border-[#58CC02] bg-[#F2FEE7] p-3">
              <div className="text-[11px] font-black text-[#46A302]">{t.accuracyLabel}</div>
              <div className="mt-1 text-lg font-black text-[#58CC02]">{accuracy}%</div>
            </div>
            <div className="rounded-2xl border-2 border-[#FF9600] bg-[#FFF3D6] p-3">
              <div className="text-[11px] font-black text-[#D97706]">{t.streakLabel}</div>
              <div className="mt-1 flex items-center justify-center gap-1 text-lg font-black text-[#FF9600]">
                <Flame className="h-4 w-4 fill-[#FF9600]" />
                {t.daysUnit(nextStreak)}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t-2 border-[#EFEFEF]">
          <button
            type="button"
            onClick={() => onComplete({ xpEarned: totalXp, accuracy, mistakes })}
            className="duo-btn duo-btn-green w-full rounded-2xl py-3.5 text-base font-black"
          >
            {t.continueBtn}
          </button>
        </div>
      </div>
    );
  }

  if (!currentQ) return null;

  const displayPrompt = localizeParserFallbackText(currentQ.prompt, locale);
  const displayInstruction = localizeParserFallbackText(currentQ.instruction, locale);

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-white">
      {/* Authentic Minimal Duolingo Top Bar (ONLY X + Progress Bar + Hearts) */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-[#AFAFAF] hover:bg-[#F3F5F7] hover:text-[#4B4B4B]"
          aria-label={t.exitAria}
        >
          <X className="h-6 w-6 stroke-[2.8]" />
        </button>

        <div className="relative h-4 flex-1 overflow-hidden rounded-full bg-[#E5E5E5]">
          <div
            className="relative h-full rounded-full bg-[#58CC02] transition-all duration-300"
            style={{ width: `${Math.max(progressPct, 6)}%` }}
          >
            <div className="absolute left-2 right-2 top-1 h-1 rounded-full bg-white/35" />
          </div>
        </div>

        <div
          className={`flex items-center gap-1 text-sm font-black text-[#FF4B4B] tabular-nums ${
            shakeHeart ? 'animate-shake' : ''
          }`}
        >
          <Heart className="h-5 w-5 fill-[#FF4B4B]" />
          <span>{hearts}</span>
        </div>
      </div>

      {/* One-Question-Per-Screen Real DW Exercise Canvas */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-2.5 space-y-4">
        {/* Inline Real DW Video Player on EVERY Video Question! */}
        {currentQ.video && (
          <InlineDwVideo key={currentQ.video.id} video={currentQ.video} locale={locale} />
        )}

        <div>
          <h2 className="text-xl font-black text-[#3C3C3C] leading-snug">{displayPrompt}</h2>
          {displayInstruction && displayInstruction !== displayPrompt && (
            <p className="mt-1 text-xs font-bold text-[#888] leading-relaxed">
              {displayInstruction}
            </p>
          )}
        </div>

        {/* Real DW MP3 Audio Speaker + Slow Turtle */}
        {currentQ.audioUrl && (
          <div className="flex items-center justify-center gap-4 py-1">
            <button
              type="button"
              onClick={() => playAudio(currentQ.audioUrl, currentQ.prompt, 1.0)}
              className="duo-btn duo-btn-blue flex h-16 w-16 items-center justify-center rounded-3xl"
              aria-label={t.playAudioAria}
            >
              <Volume2 className="h-8 w-8 text-white" />
            </button>
            <button
              type="button"
              onClick={() => playAudio(currentQ.audioUrl, currentQ.prompt, 0.72)}
              className="duo-btn duo-btn-white flex h-12 w-12 items-center justify-center rounded-2xl text-[#1CB0F6]"
              aria-label={t.slowAudioAria}
              title={t.slowAudioTitle}
            >
              <Turtle className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Context image (for non-video, non-image-choice cards) */}
        {!currentQ.video &&
          'imageUrl' in currentQ &&
          currentQ.imageUrl &&
          currentQ.kind !== 'image-choice' && (
            <div className="overflow-hidden rounded-2xl border-2 border-[#E5E5E5] max-h-[158px]">
              <img
                src={currentQ.imageUrl}
                alt={currentQ.exerciseTitle}
                className="h-[158px] w-full object-cover"
              />
            </div>
          )}

        {/* 1. IMAGE CHOICE */}
        {currentQ.kind === 'image-choice' && (
          <div className="grid grid-cols-2 gap-3">
            {currentQ.options.map((opt) => {
              const picked = selectedIds.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={status !== 'answering'}
                  onClick={() => {
                    if (currentQ.multiSelect) {
                      setSelectedIds((prev) =>
                        prev.includes(opt.id)
                          ? prev.filter((id) => id !== opt.id)
                          : [...prev, opt.id],
                      );
                    } else {
                      setSelectedIds([opt.id]);
                    }
                  }}
                  className={`duo-btn overflow-hidden rounded-2xl border-2 p-2 text-left transition ${
                    picked
                      ? 'border-[#1CB0F6] bg-[#EAF7FE] shadow-[0_4px_0_#1CB0F6]'
                      : 'border-[#E5E5E5] bg-white shadow-[0_4px_0_#E5E5E5]'
                  }`}
                >
                  {opt.imageUrl && (
                    <img
                      src={opt.imageUrl}
                      alt={opt.label || t.optionImageAlt}
                      className="aspect-[4/3] w-full rounded-xl object-cover bg-[#F3F5F7]"
                    />
                  )}
                  {opt.label && (
                    <div className="mt-2 px-1 text-center text-xs font-black text-[#3C3C3C]">
                      {opt.label}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* 2. TEXT CHOICE */}
        {currentQ.kind === 'text-choice' && (
          <div className="space-y-2.5">
            {currentQ.multiSelect && (
              <div className="text-xs font-extrabold text-[#1CB0F6]">
                {t.multiSelectHint}
              </div>
            )}
            {currentQ.options.map((opt, idx) => {
              const picked = selectedIds.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={status !== 'answering'}
                  onClick={() => {
                    if (currentQ.multiSelect) {
                      setSelectedIds((prev) =>
                        prev.includes(opt.id)
                          ? prev.filter((id) => id !== opt.id)
                          : [...prev, opt.id],
                      );
                    } else {
                      setSelectedIds([opt.id]);
                    }
                    if (!currentQ.audioUrl) speakGerman(opt.label, 0.95);
                  }}
                  className={`duo-btn w-full rounded-2xl border-2 px-4 py-3.5 text-left transition flex items-center gap-3 ${
                    picked
                      ? 'border-[#1CB0F6] bg-[#EAF7FE] text-[#1899D6] shadow-[0_4px_0_#1CB0F6]'
                      : 'border-[#E5E5E5] bg-white text-[#3C3C3C] shadow-[0_4px_0_#E5E5E5]'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 text-xs font-black ${
                      picked
                        ? 'border-[#1CB0F6] bg-white text-[#1CB0F6]'
                        : 'border-[#E5E5E5] text-[#999]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-sm font-extrabold">{opt.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 3. CLOZE (Single OR Multi-Blank, Word Bank OR Typing) */}
        {currentQ.kind === 'cloze' && (
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-[#E5E5E5] bg-[#FAFAFA] p-4 text-[15px] font-extrabold text-[#3C3C3C] leading-9 whitespace-pre-line">
              {currentQ.template.split('{{BLANK}}').map((segment, i, arr) => (
                <React.Fragment key={i}>
                  <span>{segment}</span>
                  {i < arr.length - 1 &&
                    (currentQ.mode === 'typing' ? (
                      <input
                        type="text"
                        value={blankValues[i] ?? ''}
                        disabled={status !== 'answering'}
                        onFocus={() => setActiveBlankIdx(i)}
                        onChange={(e) => {
                          const v = e.target.value;
                          setBlankValues((prev) => prev.map((x, idx) => (idx === i ? v : x)));
                        }}
                        placeholder={t.blankPlaceholder(i + 1)}
                        className="mx-1 inline-block w-28 rounded-xl border-2 border-[#1CB0F6] bg-white px-2.5 py-0.5 text-center text-sm font-black text-[#1899D6] outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        disabled={status !== 'answering'}
                        onClick={() => {
                          if (blankValues[i]) {
                            handleClearClozeSlot(i);
                          } else {
                            setActiveBlankIdx(i);
                          }
                        }}
                        className={`mx-1 inline-block min-w-[74px] rounded-xl border-b-4 px-3 py-0.5 text-center text-sm font-black transition ${
                          blankValues[i]
                            ? 'border-[#1CB0F6] bg-[#EAF7FE] text-[#1899D6]'
                            : activeBlankIdx === i
                              ? 'border-[#58CC02] bg-[#F2FEE7] text-[#46A302]'
                              : 'border-[#D4D4D4] bg-white text-[#AAA]'
                        }`}
                      >
                        {blankValues[i] || t.blankPlaceholder(i + 1)}
                      </button>
                    ))}
                </React.Fragment>
              ))}
            </div>

            {currentQ.mode === 'word-bank' ? (
              <div className="flex flex-wrap justify-center gap-2.5">
                {shuffledClozeBank.map(({ idx, word }) => {
                  const used = blankChipIndices.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={used || status !== 'answering'}
                      onClick={() => handlePickClozeChip(idx, word)}
                      className={`duo-btn rounded-2xl border-2 px-4 py-2.5 text-sm font-black transition ${
                        used
                          ? 'border-[#EFEFEF] bg-[#EFEFEF] text-transparent shadow-none'
                          : 'border-[#E5E5E5] bg-white text-[#3C3C3C] shadow-[0_3px_0_#E5E5E5]'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-1.5">
                {GERMAN_SPECIAL_CHARS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => handleInsertGermanChar(ch)}
                    className="duo-btn duo-btn-white h-9 min-w-9 rounded-xl px-2.5 text-sm font-black"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. SORTING (Horizontal Letter Merge OR Vertical Dialogue Ordering) */}
        {currentQ.kind === 'sorting' && (
          <div className="space-y-4">
            {currentQ.mergeMode ? (
              <>
                <div className="min-h-[76px] rounded-2xl border-2 border-dashed border-[#D8D8D8] bg-[#FAFAFA] p-3 flex flex-wrap items-center justify-center gap-1.5">
                  {sortedIds.length === 0 ? (
                    <span className="text-xs font-bold text-[#AFAFAF]">
                      {t.mergeHint}
                    </span>
                  ) : (
                    sortedIds.map((id) => {
                      const item = currentQ.items.find((x) => x.id === id);
                      if (!item) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={status !== 'answering'}
                          onClick={() => setSortedIds((prev) => prev.filter((x) => x !== id))}
                          className="duo-btn rounded-xl border-2 border-[#1CB0F6] bg-[#EAF7FE] px-3 py-2 text-lg font-black text-[#1899D6] shadow-[0_3px_0_#BDE5FB]"
                        >
                          {item.text}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex flex-wrap justify-center gap-2">
                  {shuffledSortItems.map((item) => {
                    const used = sortedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={used || status !== 'answering'}
                        onClick={() => setSortedIds((prev) => [...prev, item.id])}
                        className={`duo-btn min-w-[44px] rounded-xl border-2 px-3.5 py-2.5 text-lg font-black transition ${
                          used
                            ? 'border-[#EFEFEF] bg-[#F3F3F3] text-transparent shadow-none'
                            : 'border-[#E5E5E5] bg-white text-[#3C3C3C] shadow-[0_3px_0_#E5E5E5]'
                        }`}
                      >
                        {item.text}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="min-h-[104px] rounded-2xl border-2 border-dashed border-[#D8D8D8] bg-[#FAFAFA] p-3 space-y-2">
                  {sortedIds.length === 0 ? (
                    <div className="py-6 text-center text-xs font-bold text-[#AFAFAF]">
                      {t.dialogueSortHint}
                    </div>
                  ) : (
                    sortedIds.map((id, idx) => {
                      const item = currentQ.items.find((x) => x.id === id);
                      if (!item) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={status !== 'answering'}
                          onClick={() => setSortedIds((prev) => prev.filter((x) => x !== id))}
                          className="duo-btn w-full rounded-xl border-2 border-[#1CB0F6] bg-[#EAF7FE] px-3.5 py-2.5 text-left text-sm font-black text-[#1899D6] shadow-[0_3px_0_#BDE5FB]"
                        >
                          {idx + 1}. {item.text}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="space-y-2">
                  {shuffledSortItems.map((item) => {
                    const used = sortedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={used || status !== 'answering'}
                        onClick={() => {
                          setSortedIds((prev) => [...prev, item.id]);
                          speakGerman(item.text, 0.96);
                        }}
                        className={`duo-btn w-full rounded-xl border-2 px-4 py-3 text-left text-sm font-extrabold transition ${
                          used
                            ? 'border-[#EFEFEF] bg-[#F3F3F3] text-transparent shadow-none'
                            : 'border-[#E5E5E5] bg-white text-[#3C3C3C] shadow-[0_3px_0_#E5E5E5]'
                        }`}
                      >
                        {item.text}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* 5. MATCHING PAIRS */}
        {currentQ.kind === 'matching' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2.5">
              {currentQ.pairs.map((p) => {
                const matched = matchedIds.includes(p.id);
                const selected = selectedLeftId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={matched}
                    onClick={() => {
                      setSelectedLeftId(p.id);
                      if (p.leftText) speakGerman(p.leftText, 0.96);
                    }}
                    className={`duo-btn w-full min-h-[76px] rounded-2xl border-2 p-2.5 text-center text-sm font-black transition flex items-center justify-center ${
                      matched
                        ? 'border-[#B8F28B] bg-[#F2FEE7] text-[#58CC02] opacity-65 shadow-none'
                        : selected
                          ? 'border-[#1CB0F6] bg-[#EAF7FE] text-[#1899D6] shadow-[0_4px_0_#1CB0F6]'
                          : 'border-[#E5E5E5] bg-white text-[#3C3C3C] shadow-[0_4px_0_#E5E5E5]'
                    }`}
                  >
                    {p.leftText}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {shuffledMatchRight.map((p) => {
                const matched = matchedIds.includes(p.id);
                const wrongFlash = wrongPairFlash === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={matched || !selectedLeftId}
                    onClick={() => handleMatchRightTap(p.id)}
                    className={`duo-btn w-full min-h-[76px] overflow-hidden rounded-2xl border-2 p-1.5 transition flex items-center justify-center ${
                      matched
                        ? 'border-[#B8F28B] bg-[#F2FEE7] opacity-55 shadow-none'
                        : wrongFlash
                          ? 'border-[#FF4B4B] bg-[#FFDFE0] animate-shake'
                          : 'border-[#E5E5E5] bg-white shadow-[0_4px_0_#E5E5E5]'
                    }`}
                  >
                    {p.rightImageUrl ? (
                      <img
                        src={p.rightImageUrl}
                        alt={t.matchImageAlt}
                        className="h-[64px] w-full rounded-xl object-cover"
                      />
                    ) : (
                      <span className="px-2 text-xs font-black text-[#3C3C3C]">
                        {p.rightText}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 6. DICTATION (Listen to DW MP3 & Type) */}
        {currentQ.kind === 'dictation' && (
          <div className="space-y-3">
            {currentQ.hint && (
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FFE0A3] px-3 py-2 text-xs font-extrabold text-[#B45309]">
                {t.dictationHintPrefix}
                {currentQ.hint}
              </div>
            )}
            <textarea
              rows={3}
              value={dictationText}
              disabled={status !== 'answering'}
              onChange={(e) => setDictationText(e.target.value)}
              placeholder={t.dictationPlaceholder}
              className="w-full rounded-2xl border-2 border-[#DCDCDC] bg-[#FAFAFA] p-3.5 text-base font-black text-[#3C3C3C] outline-none focus:border-[#1CB0F6] focus:bg-white"
            />
            <div className="flex flex-wrap justify-center gap-1.5">
              {GERMAN_SPECIAL_CHARS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => handleInsertGermanChar(ch)}
                  className="duo-btn duo-btn-white h-9 min-w-9 rounded-xl px-2.5 text-sm font-black"
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 7. REPEAT / LISTEN & SPEAK */}
        {currentQ.kind === 'repeat' && (
          <div className="flex items-start gap-3 pt-1">
            <MascotOwl mood="happy" size={64} className="shrink-0" />
            <button
              type="button"
              onClick={() => playAudio(currentQ.audioUrl, currentQ.phrase, 0.92)}
              className="duo-btn flex-1 rounded-2xl border-2 border-[#E5E5E5] bg-white p-4 text-left shadow-[0_4px_0_#E5E5E5]"
            >
              <div className="flex items-center gap-2 text-[#1CB0F6]">
                <Volume2 className="h-5 w-5 shrink-0" />
                <span className="text-xs font-black">{t.repeatTapCta}</span>
              </div>
              <div className="mt-2 text-lg font-black text-[#3C3C3C] leading-snug">
                {currentQ.phrase}
              </div>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Check / Duolingo Green-Red Feedback Drawer */}
      <div
        className={`border-t-2 px-4 py-4 shrink-0 transition-colors ${
          status === 'correct'
            ? 'border-[#B8F28B] bg-[#D7FFB8]'
            : status === 'wrong'
              ? 'border-[#FFB8B8] bg-[#FFDFE0]'
              : 'border-[#EFEFEF] bg-white'
        }`}
      >
        {status !== 'answering' && (
          <div className="mb-3 space-y-1">
            <div className="flex items-center gap-2">
              {status === 'correct' ? (
                <>
                  <CheckCircle2 className="h-6 w-6 fill-[#58CC02] text-white shrink-0" />
                  <span className="text-base font-black text-[#46A302]">
                    {t.correctBanner}
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="h-6 w-6 fill-[#FF4B4B] text-white shrink-0" />
                  <span className="text-sm font-black text-[#EA2B2B]">
                    {t.wrongBannerPrefix}
                    {correctSummary}
                  </span>
                </>
              )}
            </div>
            {currentQ.tip && (
              <p className="text-xs font-bold text-[#4B4B4B] leading-relaxed">{currentQ.tip}</p>
            )}
          </div>
        )}

        {status === 'answering' ? (
          <button
            type="button"
            disabled={!canCheck}
            onClick={handleCheck}
            className={`duo-btn w-full rounded-2xl py-3.5 text-base font-black tracking-wide transition ${
              canCheck
                ? 'duo-btn-green'
                : 'bg-[#E5E5E5] text-[#AFAFAF] shadow-[0_4px_0_#D0D0D0] cursor-not-allowed'
            }`}
          >
            {currentQ.kind === 'repeat' ? t.repeatCheckBtn : t.checkBtn}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleContinue}
            className={`duo-btn w-full rounded-2xl py-3.5 text-base font-black tracking-wide ${
              status === 'correct' ? 'duo-btn-green' : 'duo-btn-red'
            }`}
          >
            {status === 'correct' ? t.continueBtn : t.gotItBtn}
          </button>
        )}
      </div>
    </div>
  );
};
