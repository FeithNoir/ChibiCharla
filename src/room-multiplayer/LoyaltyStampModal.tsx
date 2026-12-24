import { useEffect, useMemo } from 'react';
import { RotateCcw, Sparkles, X } from 'lucide-react';
import {
  type BakedCharacterSheet,
  getFrameRect,
} from '../character-core';

export interface StampDefinition {
  id: string;
  title: string;
  hint: string;
  tiltDeg: number;
  inkColor: string;
  fillColor: string;
  kind:
    | 'matcha'
    | 'croissant'
    | 'teapot'
    | 'star'
    | 'cocoa'
    | 'heart'
    | 'kitty'
    | 'crown';
}

export const CAFE_STAMPS: readonly StampDefinition[] = [
  {
    id: 'welcome',
    title: 'Matcha Sip',
    hint: 'Enter the café',
    tiltDeg: -6,
    inkColor: '#3A2520',
    fillColor: '#A9C28D',
    kind: 'matcha',
  },
  {
    id: 'chat-1',
    title: 'First Hello',
    hint: 'Send a chat message',
    tiltDeg: 5,
    inkColor: '#3A2520',
    fillColor: '#E8BC68',
    kind: 'croissant',
  },
  {
    id: 'wave',
    title: 'Tea Wave',
    hint: 'Wave to the room',
    tiltDeg: -4,
    inkColor: '#3A2520',
    fillColor: '#C1C4E8',
    kind: 'teapot',
  },
  {
    id: 'jump',
    title: 'Star Cookie',
    hint: 'Do a joyful jump',
    tiltDeg: 7,
    inkColor: '#3A2520',
    fillColor: '#F3D27A',
    kind: 'star',
  },
  {
    id: 'sit',
    title: 'Cozy Cocoa',
    hint: 'Take a cozy seat',
    tiltDeg: -7,
    inkColor: '#3A2520',
    fillColor: '#D6A382',
    kind: 'cocoa',
  },
  {
    id: 'chat-2',
    title: 'Latte Heart',
    hint: 'Send 2 chat messages',
    tiltDeg: 4,
    inkColor: '#3A2520',
    fillColor: '#F3A299',
    kind: 'heart',
  },
  {
    id: 'chat-4',
    title: 'Chibi Kitty',
    hint: 'Send 4 chat messages',
    tiltDeg: -5,
    inkColor: '#3A2520',
    fillColor: '#D5C3E6',
    kind: 'kitty',
  },
  {
    id: 'regular',
    title: 'Café Regular',
    hint: 'Send 6 messages or stroll',
    tiltDeg: 6,
    inkColor: '#3A2520',
    fillColor: '#E3A642',
    kind: 'crown',
  },
];

function ChibiStampArt({ stamp }: { stamp: StampDefinition }) {
  const { inkColor: ink, fillColor: fill, kind } = stamp;

  return (
    <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-12 sm:h-12" aria-hidden="true">
      {/* Ink stamp dashed circle border */}
      <circle
        cx="32"
        cy="32"
        r="28"
        fill={fill}
        fillOpacity="0.34"
        stroke={ink}
        strokeWidth="2.2"
        strokeDasharray="5 3"
      />
      <circle cx="32" cy="32" r="23.5" fill="none" stroke={ink} strokeOpacity="0.35" strokeWidth="1" />

      {kind === 'matcha' && (
        <g stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 27h26l-3 17a5 5 0 0 1-5 4H27a5 5 0 0 1-5-4l-3-17Z" fill="#FFFAF2" />
          <ellipse cx="32" cy="27" rx="13" ry="4" fill="#8FA874" />
          <path d="M44 30h3a4 4 0 0 1 0 8h-4" fill="none" />
          {/* Cute chibi face */}
          <circle cx="27" cy="36" r="1.5" fill={ink} stroke="none" />
          <circle cx="37" cy="36" r="1.5" fill={ink} stroke="none" />
          <path d="M30 39q2 2 4 0" fill="none" strokeWidth="1.8" />
          <circle cx="23.5" cy="38.5" r="2" fill="#F3A299" stroke="none" />
          <circle cx="40.5" cy="38.5" r="2" fill="#F3A299" stroke="none" />
          {/* Steam */}
          <path d="M27 20q-2-3 0-6M35 20q-2-3 0-6" fill="none" strokeWidth="1.8" strokeOpacity="0.7" />
        </g>
      )}

      {kind === 'croissant' && (
        <g stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M15 39c0-10 8-17 17-17s17 7 17 17c0 4-3 5-6 3-3-2-6-3-11-3s-8 1-11 3c-3 2-6 1-6-3Z"
            fill="#E8B85B"
          />
          <path d="M24 24l2 14M32 22v16M40 24l-2 14" fill="none" strokeWidth="1.8" />
          <circle cx="27.5" cy="32" r="1.5" fill={ink} stroke="none" />
          <circle cx="36.5" cy="32" r="1.5" fill={ink} stroke="none" />
          <path d="M30 35q2 1.8 4 0" fill="none" strokeWidth="1.7" />
        </g>
      )}

      {kind === 'teapot' && (
        <g stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 33h-5c0-5 3-7 6-6" fill="none" />
          <path d="M44 29c5 0 6 8 0 11" fill="none" />
          <circle cx="32" cy="35" r="12" fill="#C1C4E8" />
          <path d="M25 24h14l-2-4h-10l-2 4Z" fill="#FFFAF2" />
          <circle cx="32" cy="18" r="2.2" fill="#E3A642" />
          <circle cx="28" cy="35" r="1.5" fill={ink} stroke="none" />
          <circle cx="36" cy="35" r="1.5" fill={ink} stroke="none" />
          <path d="M30 38.5q2 2 4 0" fill="none" strokeWidth="1.8" />
        </g>
      )}

      {kind === 'star' && (
        <g stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M32 15l5 10.5 11.5 1.7-8.3 8.1 2 11.5L32 41.3l-10.2 5.5 2-11.5-8.3-8.1 11.5-1.7L32 15Z"
            fill="#F3D27A"
          />
          <circle cx="28" cy="32" r="1.5" fill={ink} stroke="none" />
          <circle cx="36" cy="32" r="1.5" fill={ink} stroke="none" />
          <path d="M30 35.5q2 1.8 4 0" fill="none" strokeWidth="1.7" />
        </g>
      )}

      {kind === 'cocoa' && (
        <g stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="19" y="26" width="22" height="19" rx="5" fill="#C4825A" />
          <path d="M41 30h4a4 4 0 0 1 0 9h-4" fill="none" />
          <ellipse cx="30" cy="26" rx="11" ry="3.2" fill="#FFFAF2" />
          {/* Marshmallows */}
          <rect x="24" y="22.5" width="5" height="4" rx="1.5" fill="#FFFAF2" strokeWidth="1.6" />
          <rect x="30.5" y="23" width="5" height="3.8" rx="1.5" fill="#FFFAF2" strokeWidth="1.6" />
          <circle cx="25.5" cy="35" r="1.5" fill={ink} stroke="none" />
          <circle cx="34.5" cy="35" r="1.5" fill={ink} stroke="none" />
          <path d="M28 38.5q2 2 4 0" fill="none" strokeWidth="1.8" />
        </g>
      )}

      {kind === 'heart' && (
        <g stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M32 47S16 37.5 16 26.5C16 21 20.3 17 25.2 17c3.1 0 5.4 1.6 6.8 3.9C33.4 18.6 35.7 17 38.8 17 43.7 17 48 21 48 26.5 48 37.5 32 47 32 47Z"
            fill="#F3A299"
          />
          <circle cx="27" cy="29.5" r="1.5" fill={ink} stroke="none" />
          <circle cx="37" cy="29.5" r="1.5" fill={ink} stroke="none" />
          <path d="M30 33q2 2 4 0" fill="none" strokeWidth="1.8" />
          <circle cx="23.5" cy="23.5" r="2.2" fill="#FFFAF2" fillOpacity="0.7" stroke="none" />
        </g>
      )}

      {kind === 'kitty' && (
        <g stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M19 25l3-9 7 5h6l7-5 3 9c2 3 2 7 2 9 0 8-6.7 13-15 13s-15-5-15-13c0-2 0-6 2-9Z"
            fill="#FFFAF2"
          />
          <path d="M22.5 23.5l1.2-3.5 3 2.3M41.5 23.5l-1.2-3.5-3 2.3" fill="#F3A299" stroke="none" />
          <circle cx="26.5" cy="32.5" r="1.6" fill={ink} stroke="none" />
          <circle cx="37.5" cy="32.5" r="1.6" fill={ink} stroke="none" />
          <path d="M29.5 36q1.2 1.8 2.5 0q1.3 1.8 2.5 0" fill="none" strokeWidth="1.8" />
          <circle cx="22.5" cy="35" r="2" fill="#F3A299" stroke="none" />
          <circle cx="41.5" cy="35" r="2" fill="#F3A299" stroke="none" />
        </g>
      )}

      {kind === 'crown' && (
        <g stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 41l-2-17 10 8 7-13 7 13 10-8-2 17H17Z" fill="#E3A642" />
          <rect x="17" y="40" width="30" height="5" rx="2.5" fill="#F4E3C8" />
          <circle cx="15" cy="22" r="2" fill="#FFFAF2" />
          <circle cx="32" cy="17" r="2.2" fill="#F3A299" />
          <circle cx="49" cy="22" r="2" fill="#FFFAF2" />
          <circle cx="28" cy="34" r="1.4" fill={ink} stroke="none" />
          <circle cx="36" cy="34" r="1.4" fill={ink} stroke="none" />
          <path d="M30 37q2 1.4 4 0" fill="none" strokeWidth="1.6" />
        </g>
      )}
    </svg>
  );
}

export interface LoyaltyStampModalProps {
  open: boolean;
  nickname: string;
  roomCode: string;
  cardNumber: number;
  collectedIds: readonly string[];
  portraitSheet: BakedCharacterSheet | null;
  onClose: () => void;
  onStartFreshCard: () => void;
}

export function LoyaltyStampModal({
  open,
  nickname,
  roomCode,
  cardNumber,
  collectedIds,
  portraitSheet,
  onClose,
  onStartFreshCard,
}: LoyaltyStampModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const portraitUrl = useMemo(() => {
    if (!open || !portraitSheet) return '';
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const rect = getFrameRect(0, 0, {
      cols: portraitSheet.cols,
      rows: portraitSheet.rows,
      width: portraitSheet.width,
      height: portraitSheet.height,
      frameWidth: portraitSheet.frameWidth,
      frameHeight: portraitSheet.frameHeight,
      footOffsetY: portraitSheet.footOffsetY,
    });
    const scale = portraitSheet.frameWidth / 448;
    ctx.drawImage(
      portraitSheet.canvas,
      rect.sx + 114 * scale,
      rect.sy + 32 * scale,
      220 * scale,
      220 * scale,
      0,
      0,
      96,
      96
    );
    return canvas.toDataURL('image/png');
  }, [open, portraitSheet]);

  if (!open) return null;

  const collectedSet = new Set(collectedIds);
  const count = CAFE_STAMPS.filter((s) => collectedSet.has(s.id)).length;
  const isComplete = count >= CAFE_STAMPS.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--marino-profundo)]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="loyalty-card-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] rounded-3xl bg-[var(--papel)] border-[3px] border-[var(--contorno)] shadow-2xl flex flex-col overflow-hidden">
        {/* Card Header */}
        <header className="shrink-0 px-4 py-3.5 bg-[var(--marino)] text-[var(--papel)] border-b-2 border-[var(--contorno)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[var(--papel-claro)] border-2 border-[var(--mostaza)] overflow-hidden shrink-0 flex items-center justify-center">
              {portraitUrl ? (
                <img
                  src={portraitUrl}
                  alt={nickname}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Sparkles className="w-5 h-5 text-[var(--mostaza-sombra)]" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="loyalty-card-title"
                className="text-base sm:text-lg font-extrabold leading-tight truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Café Stamp Card #{cardNumber}
              </h2>
              <p className="text-xs text-[var(--lavanda)] truncate">
                {nickname} · {roomCode} · {count}/{CAFE_STAMPS.length} stamps
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cc-btn cc-btn-ghost cc-btn-icon text-[var(--papel)]"
            aria-label="Close stamp card"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Punch Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 flex flex-col gap-4 cc-scroll">
          {/* Paper Progress Strip */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--contorno-suave)]">
              <span>{isComplete ? 'Card complete!' : 'Keep chatting & emoting to fill every stamp'}</span>
              <span className="tabular-nums text-[var(--contorno)]">
                {count}/{CAFE_STAMPS.length}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[var(--papel-sombra)] border border-[var(--contorno)]/25 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${(count / CAFE_STAMPS.length) * 100}%`,
                  backgroundColor: isComplete ? 'var(--oliva)' : 'var(--mostaza)',
                }}
              />
            </div>
          </div>

          {/* 4x2 (2x4 on narrow phones) Stamp Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            {CAFE_STAMPS.map((stamp, idx) => {
              const earned = collectedSet.has(stamp.id);
              return (
                <div
                  key={stamp.id}
                  className={`rounded-2xl p-2.5 border-2 flex flex-col items-center justify-between text-center gap-1 min-h-[112px] transition-transform duration-200 ${
                    earned
                      ? 'bg-[var(--papel-claro)] border-[var(--mostaza-sombra)] shadow-sm'
                      : 'bg-[var(--papel-sombra)]/55 border-dashed border-[var(--contorno-suave)]/35'
                  }`}
                >
                  <div className="flex-1 flex items-center justify-center">
                    {earned ? (
                      <div style={{ transform: `rotate(${stamp.tiltDeg}deg)` }}>
                        <ChibiStampArt stamp={stamp} />
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-full border-2 border-dashed border-[var(--contorno-suave)]/35 flex items-center justify-center text-sm font-extrabold text-[var(--contorno-suave)]/50 tabular-nums">
                        {idx + 1}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col leading-tight">
                    <span
                      className={`text-xs font-extrabold ${
                        earned ? 'text-[var(--contorno)]' : 'text-[var(--contorno-suave)]/80'
                      }`}
                    >
                      {stamp.title}
                    </span>
                    <span className="text-[10px] text-[var(--contorno-suave)]">
                      {earned ? 'Stamped!' : stamp.hint}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Completion Banner OR Ephemeral Note */}
          {isComplete ? (
            <div className="rounded-2xl p-3.5 bg-[var(--lavanda)]/45 border-2 border-[var(--contorno)] flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[var(--contorno)]">
                  Golden Tea Ticket Unlocked!
                </p>
                <p className="text-xs text-[var(--contorno-suave)]">
                  All 8 chibi stamps collected this session.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartFreshCard}
                className="cc-btn cc-btn-primary text-xs shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>New Card</span>
              </button>
            </div>
          ) : (
            <p className="text-center text-xs text-[var(--contorno-suave)]">
              Session-only loyalty card · clears automatically when you leave the café.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
