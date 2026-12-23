import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import {
  type CharacterAppearance,
  CHIBI_CHARLA_MANIFEST,
  CharacterSheetBaker,
  HALF_SHEET_SPEC,
  countVisibleCombinations,
  drawBakedCharacterFrame,
  getFrameForState,
} from './character-core';
import { CharacterCreator } from './character-creator-ui/CharacterCreator';
import { ChatRoom } from './room-multiplayer/ChatRoom';
import { normalizeRoomCode } from './realtime/protocol';
import { CAFE_ROOM_CONFIG } from './room-multiplayer/room-config';

type ScreenMode = 'entry' | 'creator' | 'room';

/**
 * Animated mini trio showcase rendered right on the welcome cafe scene
 * so ChibiCharla feels warm and alive immediately on arrival.
 */
function EntryShowcaseCanvas({ baker }: { baker: CharacterSheetBaker }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [assetsVersion, setAssetsVersion] = useState(() => baker.getAssetsVersion());

  useEffect(() => {
    return baker.onAssetsUpdated(() => {
      setAssetsVersion(baker.getAssetsVersion());
    });
  }, [baker]);

  const showcaseSheets = useMemo(() => {
    const looks: Array<{
      appearance: CharacterAppearance;
      xRatio: number;
      facing: 'left' | 'right';
      anim: 'idle' | 'wave' | 'celebrate';
      phaseOffset: number;
    }> = [
      {
        appearance: {
          v: 1,
          hair: 'hair-1',
          eyes: 'eyes-1',
          mouth: 'mouth-1',
          top: 'top-2',
          bottom: 'bottom-2',
          shoes: 'shoes-1',
        },
        xRatio: 0.28,
        facing: 'right',
        anim: 'idle',
        phaseOffset: 0,
      },
      {
        appearance: {
          v: 1,
          hair: 'hair-3',
          eyes: 'eyes-3',
          mouth: 'mouth-2',
          top: 'top-1',
          bottom: 'bottom-1',
          shoes: 'shoes-2',
        },
        xRatio: 0.5,
        facing: 'right',
        anim: 'wave',
        phaseOffset: 400,
      },
      {
        appearance: {
          v: 1,
          hair: 'hair-2',
          eyes: 'eyes-2',
          mouth: 'mouth-1',
          top: 'top-1',
          bottom: 'bottom-2',
          shoes: 'shoes-1',
        },
        xRatio: 0.72,
        facing: 'left',
        anim: 'idle',
        phaseOffset: 850,
      },
    ];
    return looks.map((item) => ({
      ...item,
      sheet: baker.bake(item.appearance),
    }));
  }, [baker, assetsVersion]);

  useEffect(() => {
    let rafId = 0;
    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cw = canvas.clientWidth;
        const ch = canvas.clientHeight;
        if (cw > 0 && ch > 0) {
          if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
            canvas.width = Math.round(cw * dpr);
            canvas.height = Math.round(ch * dpr);
          }
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.clearRect(0, 0, cw, ch);

            const footY = ch * 0.89;
            const charH = Math.min(ch * 0.54, cw * 0.32);

            for (const actor of showcaseSheets) {
              const cx = cw * actor.xRatio;
              // Periodic wave animation for center mascot
              const cycleMs = (now + actor.phaseOffset) % 3600;
              const activeAnim =
                actor.anim === 'wave' && cycleMs < 1400 ? 'wave' : 'idle';
              const frame = getFrameForState(activeAnim, cycleMs);

              ctx.beginPath();
              ctx.ellipse(cx, footY + 2, charH * 0.22, charH * 0.048, 0, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(58, 37, 32, 0.22)';
              ctx.fill();

              drawBakedCharacterFrame(
                ctx,
                actor.sheet,
                frame.row,
                frame.col,
                cx,
                footY,
                charH,
                actor.facing
              );
            }

            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [showcaseSheets]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block"
      aria-label="Preview of three layered chibi characters inside the cafe"
    />
  );
}

export default function App() {
  // ZERO PERSISTENCE: All session state lives purely in React memory.
  // Reloading the page resets cleanly back to the entry screen.
  const [screen, setScreen] = useState<ScreenMode>('entry');
  const [roomCode, setRoomCode] = useState<string>(() => {
    if (typeof window === 'undefined') return 'CAFE-1';
    const param = new URLSearchParams(window.location.search).get('room');
    return param ? normalizeRoomCode(param) : 'CAFE-1';
  });
  const [nickname, setNickname] = useState('');
  const [appearance, setAppearance] = useState<CharacterAppearance>(
    CHIBI_CHARLA_MANIFEST.defaults
  );

  // Single shared LRU baker for creator + room (adaptive cache size for mobile)
  const baker = useMemo(() => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    return new CharacterSheetBaker(CHIBI_CHARLA_MANIFEST, {
      maxCacheEntries: isMobile ? 12 : 30,
      spec: HALF_SHEET_SPEC,
    });
  }, []);

  const comboCount = useMemo(
    () => countVisibleCombinations(CHIBI_CHARLA_MANIFEST),
    []
  );

  const handleStartCreator = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setRoomCode((prev) => normalizeRoomCode(prev));
    setScreen('creator');
  };

  const handleEnterRoom = () => {
    if (!nickname.trim()) return;
    setRoomCode((prev) => normalizeRoomCode(prev));
    setScreen('room');
  };

  if (screen === 'creator') {
    return (
      <CharacterCreator
        manifest={CHIBI_CHARLA_MANIFEST}
        baker={baker}
        appearance={appearance}
        nickname={nickname}
        roomCode={roomCode}
        onAppearanceChange={setAppearance}
        onNicknameChange={setNickname}
        onEnterRoom={handleEnterRoom}
        onBack={() => setScreen('entry')}
      />
    );
  }

  if (screen === 'room') {
    return (
      <ChatRoom
        manifest={CHIBI_CHARLA_MANIFEST}
        baker={baker}
        roomCode={roomCode}
        nickname={nickname}
        appearance={appearance}
        onEditOutfit={() => setScreen('creator')}
        onSwitchRoom={(newCode) => setRoomCode(normalizeRoomCode(newCode))}
        onLeave={() => {
          setScreen('entry');
          setNickname('');
        }}
      />
    );
  }

  // Warm Storybook Entry Screen (100dvh, zero-margin layout)
  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[var(--papel)] text-[var(--contorno)] overflow-hidden">
      {/* Minimal Navy Header */}
      <header className="shrink-0 h-14 px-5 lg:px-8 flex items-center justify-between bg-[var(--marino)] text-[var(--papel)] border-b-2 border-[var(--contorno)]">
        <span
          className="text-xl font-extrabold tracking-tight whitespace-nowrap"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          ChibiCharla
        </span>
        <span className="text-xs font-semibold text-[var(--lavanda)] whitespace-nowrap">
          Ephemeral 2D Café Room
        </span>
      </header>

      {/* Main Split Entry */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Visual Café Stage (Top on mobile, Right hero on desktop) */}
        <section
          aria-label="Cozy cafe preview"
          className="h-[38dvh] lg:h-full lg:w-[56%] lg:order-2 relative shrink-0 overflow-hidden bg-[var(--papel-sombra)] border-b-2 lg:border-b-0 lg:border-l-2 border-[var(--contorno)]"
        >
          <img
            src={CAFE_ROOM_CONFIG.backgroundUrl}
            alt="Warm sunlit storybook café interior"
            className="w-full h-full object-cover object-bottom"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#3a2520]/25 via-transparent to-transparent pointer-events-none" />
          <div className="absolute inset-0 pointer-events-none">
            <EntryShowcaseCanvas baker={baker} />
          </div>
        </section>

        {/* Warm Paper Entry Form */}
        <section className="flex-1 min-h-0 lg:w-[44%] lg:order-1 flex flex-col justify-center p-6 sm:p-8 lg:p-12 overflow-y-auto chibi-scroll">
          <div className="max-w-md w-full self-center flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h1
                className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight text-[var(--contorno)]"
                style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
              >
                Dress a chibi. Walk into the café.
              </h1>
              <p className="text-[15px] text-[var(--contorno-suave)] leading-relaxed">
                Layer {CHIBI_CHARLA_MANIFEST.items.length} sprite sheets into {comboCount} outfits,
                chat with overhead speech bubbles, and wave with friends in real time.
              </p>
            </div>

            {/* Required Clear Zero-Persistence Entry Notice */}
            <div className="p-3.5 rounded-xl bg-[var(--papel-sombra)] border border-[var(--contorno)]/25 flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 shrink-0 text-[var(--oliva)]" />
              <p className="text-sm font-semibold text-[var(--contorno)] leading-snug">
                This room saves nothing. When you leave, your character and chat disappear.
              </p>
            </div>

            <form onSubmit={handleStartCreator} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[var(--contorno-suave)]">
                  Room code (up to 30 friends per room)
                </span>
                <input
                  type="text"
                  value={roomCode}
                  maxLength={16}
                  onChange={(e) =>
                    setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                  }
                  placeholder="CAFE-1"
                  className="h-12 px-4 rounded-xl bg-[var(--papel-claro)] border-2 border-[var(--contorno)]/30 text-base font-bold tracking-wide text-[var(--contorno)] focus:border-[var(--marino)] focus:outline-none"
                />
              </label>

              <button
                type="submit"
                className="chibi-btn h-12 px-6 rounded-xl bg-[var(--mostaza)] text-[var(--contorno)] font-extrabold text-base border-2 border-[var(--contorno)] flex items-center justify-center gap-2 cursor-pointer"
                style={{ boxShadow: '0 3px 0 var(--mostaza-sombra)' }}
              >
                <span>Create Character</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>

            <p className="text-xs text-[var(--contorno-suave)]">
              No accounts · No cookies · No localStorage · No chat history
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
