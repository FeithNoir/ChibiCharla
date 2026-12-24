import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FlipHorizontal2,
  RotateCcw,
  Shuffle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  type AnimationState,
  type CharacterAppearance,
  type CharacterManifest,
  type ColorSlot,
  type SelectableCategory,
  CharacterSheetBaker,
  ORIGINAL_COLOR_ID,
  PALETTES_BY_SLOT,
  applyColorSelection,
  applyItemSelection,
  countVisibleCombinations,
  drawBakedCharacterFrame,
  getFrameForState,
  getItemsForCategory,
  randomizeAppearance,
} from '../character-core';
import { soundFx } from '../shared/ui/sound-fx';

type CreatorTabId = 'skin' | SelectableCategory;

const CREATOR_TABS: readonly { id: CreatorTabId; label: string }[] = [
  { id: 'skin', label: 'Skin' },
  { id: 'hair', label: 'Hair' },
  { id: 'eyes', label: 'Eyes' },
  { id: 'mouth', label: 'Mouth' },
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
  { id: 'shoes', label: 'Shoes' },
];

const PREVIEW_ANIMS: readonly { id: AnimationState; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'wave', label: 'Wave' },
  { id: 'celebrate', label: 'Jump' },
  { id: 'sit', label: 'Sit' },
];

function tabToColorSlot(tab: CreatorTabId): ColorSlot | null {
  if (tab === 'mouth') return null;
  return tab;
}

export interface CharacterCreatorProps {
  manifest: CharacterManifest;
  baker: CharacterSheetBaker;
  appearance: CharacterAppearance;
  nickname: string;
  roomCode: string;
  onAppearanceChange: (next: CharacterAppearance) => void;
  onNicknameChange: (nick: string) => void;
  onEnterRoom: () => void;
  onBack: () => void;
}

/**
 * Decoupled Character Creator UI (portable to Woodheart Cafe).
 * Zero room/network/router imports — receives manifest & baker as inputs,
 * persists nothing, and emits plain CharacterAppearance JSON IDs (including curated palette IDs).
 */
export function CharacterCreator({
  manifest,
  baker,
  appearance,
  nickname,
  roomCode,
  onAppearanceChange,
  onNicknameChange,
  onEnterRoom,
  onBack,
}: CharacterCreatorProps) {
  const [activeTab, setActiveTab] = useState<CreatorTabId>('skin');
  const [previewAnim, setPreviewAnim] = useState<AnimationState>('idle');
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [muted, setMuted] = useState(soundFx.isMuted());
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [assetsVersion, setAssetsVersion] = useState(() => baker.getAssetsVersion());

  useEffect(() => {
    return baker.onAssetsUpdated(() => {
      setAssetsVersion(baker.getAssetsVersion());
    });
  }, [baker]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animStartRef = useRef<number>(performance.now());
  const animStateRef = useRef<AnimationState>('idle');
  const facingRef = useRef<'left' | 'right'>('right');

  const bakedSheet = useMemo(
    () => baker.bake(appearance),
    [baker, appearance, assetsVersion]
  );
  const bakedRef = useRef(bakedSheet);
  bakedRef.current = bakedSheet;
  animStateRef.current = previewAnim;
  facingRef.current = facing;

  const comboCount = useMemo(() => countVisibleCombinations(manifest), [manifest]);
  const colorSlot = tabToColorSlot(activeTab);
  const activeColorId = colorSlot
    ? appearance.colors?.[colorSlot] ?? ORIGINAL_COLOR_ID
    : ORIGINAL_COLOR_ID;
  const activePalette = colorSlot ? PALETTES_BY_SLOT[colorSlot] : null;
  const skinColorId = appearance.colors?.skin;

  const selectableTab = activeTab === 'skin' ? null : activeTab;
  const tabItems = useMemo(
    () => (selectableTab ? getItemsForCategory(manifest, selectableTab) : []),
    [manifest, selectableTab]
  );
  const tabRule = selectableTab ? manifest.categories[selectableTab] : null;

  // Pre-compute tinted thumbnails from frame (0,0) (or frame (2,0) for mouths)
  const thumbnails = useMemo(() => {
    const map: Record<string, string> = {};
    const slotColor = selectableTab && selectableTab !== 'mouth'
      ? appearance.colors?.[selectableTab]
      : undefined;
    for (const item of tabItems) {
      map[item.id] = baker.getItemThumbnail(item, slotColor, skinColorId);
    }
    return map;
  }, [baker, tabItems, selectableTab, appearance.colors, skinColorId, assetsVersion]);

  // Animated 60fps Canvas preview with foot anchor & shadow ellipse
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

            const elapsed = now - animStartRef.current;
            const currentAnim = animStateRef.current;
            const frame = getFrameForState(currentAnim, elapsed);

            if (currentAnim === 'wave' && elapsed > 1800) {
              animStartRef.current = now;
            }
            if (currentAnim === 'celebrate' && elapsed > 1500) {
              animStartRef.current = now;
            }

            const centerX = cw / 2;
            const footY = ch * 0.84;
            const charHeight = Math.min(ch * 0.78, cw * 0.82);

            const jumpScale = currentAnim === 'celebrate' && frame.col === 2 ? 0.72 : 1;
            ctx.beginPath();
            ctx.ellipse(
              centerX,
              footY + 2,
              charHeight * 0.24 * jumpScale,
              charHeight * 0.048 * jumpScale,
              0,
              0,
              Math.PI * 2
            );
            ctx.fillStyle = 'rgba(58, 37, 32, 0.16)';
            ctx.fill();

            drawBakedCharacterFrame(
              ctx,
              bakedRef.current,
              frame.row,
              frame.col,
              centerX,
              footY,
              charHeight,
              facingRef.current
            );

            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleSelectItem = (itemId: string | null) => {
    if (!selectableTab) return;
    const next = applyItemSelection(appearance, selectableTab, itemId, manifest);
    if (next !== appearance) {
      soundFx.playPop();
      onAppearanceChange(next);
    }
  };

  const handleSelectColor = (slot: ColorSlot, colorId: string) => {
    const next = applyColorSelection(appearance, slot, colorId, manifest);
    soundFx.playPop();
    onAppearanceChange(next);
  };

  const handleAnimPick = (anim: AnimationState) => {
    setPreviewAnim(anim);
    animStartRef.current = performance.now();
    if (anim === 'wave') soundFx.playChime('wave');
    else if (anim === 'celebrate') soundFx.playChime('celebrate');
    else soundFx.playPop();
  };

  const handleRandomize = () => {
    soundFx.playChime('wave');
    onAppearanceChange(randomizeAppearance(manifest));
  };

  const handleReset = () => {
    soundFx.playPop();
    onAppearanceChange(manifest.defaults);
  };

  const handleExportSheet = async () => {
    if (exporting) return;
    setExporting(true);
    setExportNotice(null);
    try {
      const blob = await baker.exportFullResolutionBlob(appearance);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `chibi-${(nickname.trim() || 'character').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-2688x1512.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setExportNotice('Exported 2688×1512 PNG sheet');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundFx.setMuted(next);
    setMuted(next);
  };

  const trimmedNick = nickname.trim();
  const canEnter = trimmedNick.length >= 1 && trimmedNick.length <= 20;

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[var(--papel)] text-[var(--contorno)] overflow-hidden">
      {/* Slim Navy Top Bar */}
      <header className="shrink-0 h-14 px-4 lg:px-6 flex items-center justify-between gap-4 bg-[var(--marino)] text-[var(--papel)] border-b-2 border-[var(--contorno)]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="chibi-btn h-9 px-3 rounded-lg flex items-center gap-1.5 text-sm font-semibold text-[var(--papel)] hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Back to welcome screen"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back</span>
          </button>
          <span
            className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ChibiCharla
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs text-[var(--lavanda)] whitespace-nowrap shrink-0">
          <span>Room {roomCode}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{comboCount} outfits</span>
          <span aria-hidden="true">·</span>
          <span>9 baked layers</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleMute}
            className="chibi-btn h-9 w-9 rounded-lg flex items-center justify-center text-[var(--papel)] hover:bg-white/10 cursor-pointer"
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            title={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleExportSheet}
            disabled={exporting}
            className="chibi-btn h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold bg-[var(--morado)] text-white hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            title="Export full 2688×1512 Woodheart Café sprite sheet"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{exporting ? 'Baking…' : 'Export Sheet'}</span>
          </button>
        </div>
      </header>

      {/* Main Split Studio */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT: Live Animated Preview Pedestal */}
        <section
          aria-label="Character preview"
          className="h-[40dvh] lg:h-full lg:w-[45%] shrink-0 flex flex-col justify-between p-4 lg:p-6 bg-[var(--papel-sombra)] border-b-2 lg:border-b-0 lg:border-r-2 border-[var(--contorno)] relative"
        >
          <div className="flex items-center justify-between gap-2 z-10">
            <span className="text-xs font-semibold text-[var(--contorno-suave)] whitespace-nowrap">
              Live preview · {bakedSheet.layerCount} layers baked
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRandomize}
                className="chibi-btn h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-bold bg-[var(--papel-claro)] text-[var(--contorno)] border border-[var(--contorno)]/40 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Randomize</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="chibi-btn h-9 w-9 rounded-lg flex items-center justify-center bg-[var(--papel-claro)] text-[var(--contorno)] border border-[var(--contorno)]/40 cursor-pointer"
                aria-label="Reset outfit"
                title="Reset outfit"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 relative flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className="w-full h-full block"
              aria-label="Animated layered chibi character preview"
            />
            {exportNotice && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-[var(--marino)] text-[var(--papel)] text-xs font-semibold shadow-sm whitespace-nowrap">
                {exportNotice}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 z-10">
            <div
              role="group"
              aria-label="Preview animation"
              className="flex items-center gap-1 p-1 rounded-xl bg-[var(--papel-claro)] border border-[var(--contorno)]/25"
            >
              {PREVIEW_ANIMS.map((anim) => {
                const active = previewAnim === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => handleAnimPick(anim.id)}
                    className={`chibi-btn h-8 px-2.5 sm:px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[var(--marino)] text-[var(--papel)]'
                        : 'text-[var(--contorno-suave)] hover:text-[var(--contorno)]'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setFacing((f) => (f === 'right' ? 'left' : 'right'));
                soundFx.playPop();
              }}
              className="chibi-btn h-10 px-3 rounded-xl flex items-center gap-1.5 text-xs font-bold bg-[var(--papel-claro)] text-[var(--contorno)] border border-[var(--contorno)]/25 cursor-pointer"
              aria-label="Flip character direction"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{facing === 'right' ? 'Right' : 'Left'}</span>
            </button>
          </div>
        </section>

        {/* RIGHT: Category Tabs + Color Swatches + Wardrobe Grid + Enter CTA */}
        <section className="flex-1 min-h-0 flex flex-col bg-[var(--papel)] overflow-hidden">
          <div className="shrink-0 px-4 pt-3 pb-2 lg:px-6 lg:pt-5 border-b border-[var(--contorno)]/15 flex flex-col gap-2">
            <div
              role="tablist"
              aria-label="Wardrobe categories"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 chibi-scroll"
            >
              {CREATOR_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveTab(tab.id);
                      soundFx.playPop();
                    }}
                    className={`chibi-btn min-h-[44px] px-4 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[var(--marino)] text-[var(--papel)]'
                        : 'bg-[var(--papel-sombra)] text-[var(--contorno-suave)] hover:text-[var(--contorno)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-xs text-[var(--contorno-suave)]">
              <span className="font-semibold text-[var(--contorno)]">
                {activeTab === 'skin' ? 'Base Skin Tone' : tabRule?.label}
              </span>
              <span>
                {activeTab === 'skin'
                  ? 'Preserves outlines & warm shading'
                  : tabRule?.allowNone
                    ? 'Optional · tap active to remove'
                    : activeTab === 'eyes'
                      ? 'Preserves sclera, highlights & lashes'
                      : 'Required layer'}
              </span>
            </div>

            {/* Compact Café Color Swatch Strip (shown on Hair, Eyes, Top, Bottom, Shoes) */}
            {activeTab !== 'skin' && colorSlot && activePalette && (
              <div className="flex items-center gap-2 pt-1 overflow-x-auto pb-1 chibi-scroll">
                <span className="text-xs font-semibold text-[var(--contorno-suave)] shrink-0">
                  Color
                </span>
                {activePalette.map((swatch) => {
                  const selected = activeColorId === swatch.id;
                  const isDark = ['#384468', '#373F63', '#4A3128', '#633C29', '#6B493A', '#6D5278', '#6E4530', '#5A6778', '#755B94'].includes(swatch.hex);
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => handleSelectColor(colorSlot, swatch.id)}
                      title={swatch.label}
                      aria-label={`${colorSlot} color: ${swatch.label}`}
                      aria-pressed={selected}
                      className={`chibi-btn w-8 h-8 rounded-full shrink-0 flex items-center justify-center border-2 cursor-pointer ${
                        selected
                          ? 'border-[var(--contorno)] scale-110 shadow-sm'
                          : 'border-[var(--contorno)]/25 hover:border-[var(--contorno)]/60'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    >
                      {selected ? (
                        <Check
                          className="w-4 h-4"
                          style={{ color: isDark ? '#FBF3E7' : '#3A2520' }}
                        />
                      ) : swatch.id === ORIGINAL_COLOR_ID ? (
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: 'rgba(58, 37, 32, 0.35)' }}
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Scrollable Skin Tone Cards OR Wardrobe Item Thumbnail Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 lg:p-6 chibi-scroll">
            {activeTab === 'skin' && activePalette ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 lg:gap-4">
                {activePalette.map((swatch) => {
                  const selected = activeColorId === swatch.id;
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => handleSelectColor('skin', swatch.id)}
                      aria-pressed={selected}
                      className={`chibi-btn min-h-[112px] p-3.5 rounded-2xl flex flex-col items-center justify-center gap-2.5 border-2 text-center cursor-pointer ${
                        selected
                          ? 'bg-[var(--lavanda)]/45 border-[var(--mostaza-sombra)] shadow-sm'
                          : 'bg-[var(--papel-claro)] border-[var(--contorno)]/15 hover:border-[var(--contorno)]/40'
                      }`}
                    >
                      <span
                        className="w-14 h-14 rounded-full border-2 border-[var(--contorno)]/40 flex items-center justify-center shadow-inner"
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {selected && (
                          <Check
                            className="w-6 h-6"
                            style={{
                              color:
                                swatch.id === 'cocoa' || swatch.id === 'espresso'
                                  ? '#FBF3E7'
                                  : '#3A2520',
                            }}
                          />
                        )}
                      </span>
                      <span className="text-sm font-bold text-[var(--contorno)]">
                        {swatch.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3 lg:gap-4">
                {selectableTab && tabRule?.allowNone && (
                  <button
                    type="button"
                    onClick={() => handleSelectItem(null)}
                    className={`chibi-btn min-h-[124px] p-3 rounded-2xl flex flex-col items-center justify-center gap-2 border-2 text-center cursor-pointer ${
                      appearance[selectableTab] === null
                        ? 'bg-[var(--lavanda)]/45 border-[var(--mostaza-sombra)] shadow-sm'
                        : 'bg-[var(--papel-claro)] border-[var(--contorno)]/15 hover:border-[var(--contorno)]/40'
                    }`}
                  >
                    <div className="w-16 h-16 rounded-xl border-2 border-dashed border-[var(--contorno-suave)]/45 flex items-center justify-center text-xs font-bold text-[var(--contorno-suave)]">
                      None
                    </div>
                    <span className="text-sm font-bold text-[var(--contorno)]">
                      {selectableTab === 'shoes' ? 'Barefoot' : 'No Hair'}
                    </span>
                    <span className="text-xs text-[var(--contorno-suave)]">
                      {appearance[selectableTab] === null ? 'Selected' : 'Optional'}
                    </span>
                  </button>
                )}

                {selectableTab &&
                  tabItems.map((item) => {
                    const selected = appearance[selectableTab] === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectItem(item.id)}
                        className={`chibi-btn min-h-[124px] p-3 rounded-2xl flex flex-col items-center justify-between gap-2 border-2 text-center cursor-pointer ${
                          selected
                            ? 'bg-[var(--lavanda)]/45 border-[var(--mostaza-sombra)] shadow-sm'
                            : 'bg-[var(--papel-claro)] border-[var(--contorno)]/15 hover:border-[var(--contorno)]/40'
                        }`}
                      >
                        <div className="w-20 h-20 rounded-xl bg-[var(--papel)] flex items-center justify-center overflow-hidden">
                          {thumbnails[item.id] ? (
                            <img
                              src={thumbnails[item.id]}
                              alt={item.label}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span
                              className="w-8 h-8 rounded-full border border-[var(--contorno)]/30"
                              style={{ backgroundColor: item.colorSwatch }}
                            />
                          )}
                        </div>
                        <div className="flex flex-col gap-0.5 min-w-0 w-full">
                          <span className="text-sm font-bold text-[var(--contorno)] truncate">
                            {item.label}
                          </span>
                          <span className="text-xs text-[var(--contorno-suave)]">
                            {selected ? 'Selected' : item.description?.split(' ').slice(0, 2).join(' ')}
                          </span>
                        </div>
                      </button>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Bottom Enter Room Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (canEnter) onEnterRoom();
            }}
            className="shrink-0 p-4 lg:px-6 lg:py-4 bg-[var(--papel-sombra)] border-t-2 border-[var(--contorno)] flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <label className="flex-1 min-w-0 flex flex-col gap-1">
              <span className="text-xs font-bold text-[var(--contorno-suave)]">
                Temporary nickname (not saved)
              </span>
              <input
                type="text"
                value={nickname}
                maxLength={20}
                onChange={(e) => onNicknameChange(e.target.value)}
                placeholder="Enter a nickname…"
                className="h-11 px-3.5 rounded-xl bg-[var(--papel-claro)] border-2 border-[var(--contorno)]/30 text-[15px] font-semibold text-[var(--contorno)] placeholder:text-[var(--contorno-suave)]/60 focus:border-[var(--marino)] focus:outline-none"
                required
              />
            </label>
            <button
              type="submit"
              disabled={!canEnter}
              className="chibi-btn sm:self-end h-11 px-6 rounded-xl bg-[var(--mostaza)] text-[var(--contorno)] font-extrabold text-base border-2 border-[var(--contorno)] flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              style={{ boxShadow: '0 3px 0 var(--mostaza-sombra)' }}
            >
              <span>Enter Room</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
