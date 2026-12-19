import React from 'react';
import type { MascotMood } from '../types/learning';

interface MascotOwlProps {
  mood?: MascotMood;
  size?: number;
  className?: string;
}

/**
 * Klara die Eule — Original Duolingo-inspired German mascot owl
 * wearing a tiny black-red-gold German scarf, expressing streak emotions.
 */
export const MascotOwl: React.FC<MascotOwlProps> = ({
  mood = 'happy',
  size = 76,
  className = '',
}) => {
  const bodyColor =
    mood === 'urgent'
      ? '#FF5C39'
      : mood === 'frozen'
        ? '#45C4F9'
        : mood === 'pleading'
          ? '#6BD615'
          : '#58CC02';

  const bellyColor =
    mood === 'urgent'
      ? '#FF9C7E'
      : mood === 'frozen'
        ? '#B8ECFF'
        : '#89E219';

  const darkAccent =
    mood === 'urgent'
      ? '#CC3314'
      : mood === 'frozen'
        ? '#1899D6'
        : '#46A302';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={`Klara mascot (${mood})`}
    >
      {/* Flame aura when urgent */}
      {mood === 'urgent' && (
        <path
          d="M60 4C72 18 96 20 98 46C106 54 108 74 96 92C85 107 72 114 60 114C48 114 35 107 24 92C12 74 14 54 22 46C24 20 48 18 60 4Z"
          fill="#FF9600"
          fillOpacity="0.28"
        />
      )}

      {/* Ice ring when frozen */}
      {mood === 'frozen' && (
        <circle cx="60" cy="64" r="50" fill="#B8ECFF" fillOpacity="0.35" stroke="#1CB0F6" strokeWidth="3" strokeDasharray="6 6" />
      )}

      {/* Feet */}
      <ellipse cx="46" cy="107" rx="9" ry="5" fill="#FF9600" />
      <ellipse cx="74" cy="107" rx="9" ry="5" fill="#FF9600" />

      {/* Ear tufts */}
      <path d="M27 32L36 16L48 28Z" fill={darkAccent} />
      <path d="M93 32L84 16L72 28Z" fill={darkAccent} />

      {/* Body */}
      <rect x="22" y="24" width="76" height="82" rx="38" fill={bodyColor} />

      {/* Wings */}
      <ellipse
        cx="21"
        cy="68"
        rx="9"
        ry="18"
        transform={mood === 'proud' ? 'rotate(24 21 68)' : 'rotate(-10 21 68)'}
        fill={darkAccent}
      />
      <ellipse
        cx="99"
        cy="68"
        rx="9"
        ry="18"
        transform={mood === 'proud' ? 'rotate(-24 99 68)' : 'rotate(10 99 68)'}
        fill={darkAccent}
      />

      {/* Belly */}
      <ellipse cx="60" cy="79" rx="24" ry="20" fill={bellyColor} />
      <path d="M48 76C51 79 54 79 57 76" stroke={darkAccent} strokeWidth="2.6" strokeLinecap="round" opacity="0.55" />
      <path d="M63 76C66 79 69 79 72 76" stroke={darkAccent} strokeWidth="2.6" strokeLinecap="round" opacity="0.55" />

      {/* German Flag Scarf (Black - Red - Gold) */}
      <rect x="33" y="66" width="54" height="6" rx="3" fill="#222222" />
      <rect x="33" y="71" width="54" height="5" rx="2" fill="#E63946" />
      <rect x="33" y="75" width="54" height="4" rx="2" fill="#FFC800" />
      <rect x="70" y="75" width="11" height="16" rx="4" fill="#E63946" />
      <rect x="70" y="85" width="11" height="6" rx="2" fill="#FFC800" />

      {/* Eye whites */}
      <circle cx="44" cy="48" r="14" fill="#FFFFFF" />
      <circle cx="76" cy="48" r="14" fill="#FFFFFF" />

      {/* Pupils by mood */}
      {mood === 'urgent' ? (
        <>
          <circle cx="46" cy="49" r="6" fill="#2B2B2B" />
          <circle cx="74" cy="49" r="6" fill="#2B2B2B" />
          <circle cx="48" cy="47" r="2" fill="#FFFFFF" />
          <circle cx="76" cy="47" r="2" fill="#FFFFFF" />
          {/* Angry / urgent brows */}
          <path d="M32 34L54 41" stroke="#7A1300" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M88 34L66 41" stroke="#7A1300" strokeWidth="4.5" strokeLinecap="round" />
          {/* Sweat drop */}
          <path d="M97 34C97 34 103 42 103 46C103 49.3 100.3 52 97 52C93.7 52 91 49.3 91 46C91 42 97 34 97 34Z" fill="#1CB0F6" />
        </>
      ) : mood === 'pleading' ? (
        <>
          <circle cx="45" cy="50" r="8" fill="#2B2B2B" />
          <circle cx="75" cy="50" r="8" fill="#2B2B2B" />
          <circle cx="42" cy="46" r="3" fill="#FFFFFF" />
          <circle cx="72" cy="46" r="3" fill="#FFFFFF" />
          <circle cx="48" cy="53" r="1.5" fill="#FFFFFF" />
          <circle cx="78" cy="53" r="1.5" fill="#FFFFFF" />
          {/* Worried brows */}
          <path d="M32 38L49 34" stroke={darkAccent} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M88 38L71 34" stroke={darkAccent} strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : mood === 'proud' ? (
        <>
          {/* Happy smiling arcs */}
          <path d="M36 49C39 42 49 42 52 49" stroke="#2B2B2B" strokeWidth="4" strokeLinecap="round" />
          <path d="M68 49C71 42 81 42 84 49" stroke="#2B2B2B" strokeWidth="4" strokeLinecap="round" />
          {/* Sparkle */}
          <path d="M96 20L98 26L104 28L98 30L96 36L94 30L88 28L94 26L96 20Z" fill="#FFC800" />
        </>
      ) : (
        <>
          <circle cx="46" cy="48" r="7" fill="#2B2B2B" />
          <circle cx="74" cy="48" r="7" fill="#2B2B2B" />
          <circle cx="48" cy="45" r="2.5" fill="#FFFFFF" />
          <circle cx="76" cy="45" r="2.5" fill="#FFFFFF" />
        </>
      )}

      {/* Beak */}
      <path d="M53 56H67L60 66L53 56Z" fill="#FFC800" stroke="#E59800" strokeWidth="1.5" strokeLinejoin="round" />

      {/* Blush */}
      {mood !== 'urgent' && (
        <>
          <ellipse cx="32" cy="58" rx="4.5" ry="2.5" fill="#FF85A1" fillOpacity="0.55" />
          <ellipse cx="88" cy="58" rx="4.5" ry="2.5" fill="#FF85A1" fillOpacity="0.55" />
        </>
      )}
    </svg>
  );
};
