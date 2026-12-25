import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CupSoda,
  Download,
  FlipHorizontal2,
  X,
} from 'lucide-react';
import {
  type AnimationState,
  type CharacterAppearance,
  type CafeDrinkId,
  CharacterSheetBaker,
  FULL_SHEET_SPEC,
  drawBakedCharacterFrame,
  drawHeldPixelDrink,
  getCafeDrinkById,
  getFrameForState,
  pickRandomCafeDrink,
} from '../character-core';
import { soundFx } from '../shared/ui/sound-fx';

type BoothBackgroundId =
  | 'transparent'
  | 'dots'
  | 'stripes'
  | 'gingham'
  | 'stars'
  | 'checker';

type BoothFrameId = 'none' | 'polaroid' | 'sticker' | 'postcard';
type BoothCropId = 'full' | 'portrait';

const BACKGROUNDS: readonly { id: BoothBackgroundId; label: string; swatch: string }[] = [
  { id: 'transparent', label: 'Clear', swatch: 'transparent' },
  { id: 'dots', label: 'Cream Dots', swatch: '#FBF3E7' },
  { id: 'stripes', label: 'Matcha', swatch: '#DDE7D1' },
  { id: 'gingham', label: 'Berry', swatch: '#F7D8DC' },
  { id: 'stars', label: 'Starry', swatch: '#353B5C' },
  { id: 'checker', label: 'Honey', swatch: '#F7E1A8' },
];

const FRAMES: readonly { id: BoothFrameId; label: string }[] = [
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'postcard', label: 'Postcard' },
  { id: 'sticker', label: 'Sticker' },
  { id: 'none', label: 'Clean' },
];

const POSES: readonly { id: AnimationState; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'wave', label: 'Wave' },
  { id: 'celebrate', label: 'Jump' },
  { id: 'walk', label: 'Walk' },
  { id: 'sit', label: 'Sit' },
];

function drawBoothPattern(
  ctx: CanvasRenderingContext2D,
  bg: BoothBackgroundId,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  if (bg === 'transparent') return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (bg === 'dots') {
    ctx.fillStyle = '#FBF3E7';
    ctx.fillRect(x, y, w, h);
    const step = w * 0.08;
    ctx.fillStyle = '#E8CEAA';
    for (let gy = y + step * 0.5; gy < y + h + step; gy += step) {
      const row = Math.round((gy - y) / step);
      const off = row % 2 === 0 ? 0 : step * 0.5;
      for (let gx = x + off; gx < x + w + step; gx += step) {
        ctx.beginPath();
        ctx.arc(gx, gy, step * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (bg === 'stripes') {
    ctx.fillStyle = '#E9F0DF';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#CBDAB8';
    const stripe = w * 0.065;
    for (let d = -h; d < w + h; d += stripe * 2) {
      ctx.beginPath();
      ctx.moveTo(x + d, y);
      ctx.lineTo(x + d + stripe, y);
      ctx.lineTo(x + d + stripe - h * 0.45, y + h);
      ctx.lineTo(x + d - h * 0.45, y + h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (bg === 'gingham') {
    ctx.fillStyle = '#FFF5F6';
    ctx.fillRect(x, y, w, h);
    const cell = w * 0.085;
    ctx.fillStyle = 'rgba(240, 160, 174, 0.34)';
    for (let gx = x; gx < x + w + cell; gx += cell * 2) {
      ctx.fillRect(gx, y, cell, h);
    }
    for (let gy = y; gy < y + h + cell; gy += cell * 2) {
      ctx.fillRect(x, gy, w, cell);
    }
  } else if (bg === 'stars') {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, '#2B3150');
    grad.addColorStop(1, '#4C4773');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    // Deterministic twinkling star scatter
    for (let i = 0; i < 42; i++) {
      const fx = x + (((i * 73 + 19) % 100) / 100) * w;
      const fy = y + (((i * 41 + 11) % 100) / 100) * h;
      const r = (i % 3 === 0 ? 0.0085 : 0.0045) * w;
      ctx.fillStyle = i % 4 === 0 ? '#F3D27A' : '#FBF3E7';
      ctx.globalAlpha = 0.45 + (i % 5) * 0.1;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (bg === 'checker') {
    ctx.fillStyle = '#FFF9E8';
    ctx.fillRect(x, y, w, h);
    const cell = w * 0.1;
    ctx.fillStyle = '#F3D691';
    for (let row = 0; row * cell < h + cell; row++) {
      for (let col = 0; col * cell < w + cell; col++) {
        if ((row + col) % 2 === 0) {
          ctx.fillRect(x + col * cell, y + row * cell, cell, cell);
        }
      }
    }
  }

  ctx.restore();
}

export interface PhotoBoothModalProps {
  open: boolean;
  baker: CharacterSheetBaker;
  appearance: CharacterAppearance;
  nickname: string;
  initialDrink?: CafeDrinkId | null;
  onClose: () => void;
}

export function PhotoBoothModal({
  open,
  baker,
  appearance,
  nickname,
  initialDrink = null,
  onClose,
}: PhotoBoothModalProps) {
  const [bg, setBg] = useState<BoothBackgroundId>('dots');
  const [frame, setFrame] = useState<BoothFrameId>('polaroid');
  const [crop, setCrop] = useState<BoothCropId>('full');
  const [pose, setPose] = useState<AnimationState>('idle');
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [drinkId, setDrinkId] = useState<CafeDrinkId | null>(initialDrink);
  const [caption, setCaption] = useState('');
  const [flashing, setFlashing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const previewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (open) {
      setDrinkId(initialDrink);
      setCaption(nickname.trim() || 'ChibiCharla');
      setNotice(null);
    }
  }, [open, initialDrink, nickname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const previewSheet = useMemo(
    () => (open ? baker.bake(appearance) : null),
    [open, baker, appearance]
  );

  const renderBoothCanvas = useCallback(
    (
      canvas: HTMLCanvasElement,
      sheet: NonNullable<typeof previewSheet>,
      exportScale: number
    ) => {
      const isPolaroid = frame === 'polaroid';
      const cw = Math.round(512 * exportScale);
      const ch = Math.round((isPolaroid ? 600 : 512) * exportScale);
      canvas.width = cw;
      canvas.height = ch;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, cw, ch);

      const pad = isPolaroid ? Math.round(32 * exportScale) : frame === 'postcard' ? Math.round(24 * exportScale) : frame === 'sticker' ? Math.round(22 * exportScale) : 0;
      const bottomPad = isPolaroid ? Math.round(108 * exportScale) : pad;
      const innerX = pad;
      const innerY = pad;
      const innerW = cw - pad * 2;
      const innerH = ch - pad - bottomPad;

      // Outer frame fill
      if (isPolaroid) {
        ctx.fillStyle = '#FFFAF2';
        ctx.beginPath();
        ctx.roundRect(0, 0, cw, ch, 18 * exportScale);
        ctx.fill();
        ctx.strokeStyle = '#3A2520';
        ctx.lineWidth = Math.max(2, 6 * exportScale);
        ctx.strokeRect(
          3 * exportScale,
          3 * exportScale,
          cw - 6 * exportScale,
          ch - 6 * exportScale
        );
      } else if (frame === 'postcard') {
        ctx.fillStyle = '#FBF3E7';
        ctx.fillRect(0, 0, cw, ch);
        ctx.strokeStyle = '#3A2520';
        ctx.lineWidth = Math.max(2, 6 * exportScale);
        ctx.strokeRect(
          6 * exportScale,
          6 * exportScale,
          cw - 12 * exportScale,
          ch - 12 * exportScale
        );
        ctx.strokeStyle = '#C4823A';
        ctx.lineWidth = Math.max(1.5, 2.5 * exportScale);
        ctx.strokeRect(
          16 * exportScale,
          16 * exportScale,
          cw - 32 * exportScale,
          ch - 32 * exportScale
        );
      } else if (frame === 'sticker') {
        if (bg !== 'transparent') {
          ctx.fillStyle = '#FFFAF2';
          ctx.beginPath();
          ctx.roundRect(4 * exportScale, 4 * exportScale, cw - 8 * exportScale, ch - 8 * exportScale, 48 * exportScale);
          ctx.fill();
        }
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(innerX, innerY, innerW, innerH, 36 * exportScale);
        ctx.clip();
      }

      // Inner patterned backdrop (leaves true alpha when bg === 'transparent')
      drawBoothPattern(ctx, bg, innerX, innerY, innerW, innerH);

      // Clip character inside photo window when framed
      ctx.save();
      ctx.beginPath();
      if (frame === 'sticker') {
        ctx.roundRect(innerX, innerY, innerW, innerH, 36 * exportScale);
      } else {
        ctx.rect(innerX, innerY, innerW, innerH);
      }
      ctx.clip();

      const animFrame = getFrameForState(
        pose,
        pose === 'wave' ? 420 : pose === 'celebrate' ? 520 : pose === 'walk' ? 240 : 0
      );

      const centerX = innerX + innerW / 2;
      const charH =
        crop === 'portrait'
          ? innerH * 1.18
          : innerH * 0.86;
      const footY =
        crop === 'portrait'
          ? innerY + innerH * 1.38
          : innerY + innerH * 0.91;

      // Soft ground shadow for full-body non-transparent captures
      if (crop === 'full' && bg !== 'transparent') {
        ctx.beginPath();
        ctx.ellipse(
          centerX,
          footY + 2 * exportScale,
          charH * 0.22,
          charH * 0.044,
          0,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = bg === 'stars' ? 'rgba(15, 16, 30, 0.35)' : 'rgba(58, 37, 32, 0.16)';
        ctx.fill();
      }

      drawBakedCharacterFrame(
        ctx,
        sheet,
        animFrame.row,
        animFrame.col,
        centerX,
        footY,
        charH,
        facing
      );

      if (drinkId) {
        drawHeldPixelDrink(
          ctx,
          drinkId,
          pose,
          animFrame.col,
          centerX,
          footY,
          charH,
          facing
        );
      }

      ctx.restore();

      // Finish frame decorative borders
      if (frame === 'sticker') {
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = '#3A2520';
        ctx.lineWidth = Math.max(2, 5 * exportScale);
        ctx.setLineDash([12 * exportScale, 8 * exportScale]);
        ctx.beginPath();
        ctx.roundRect(innerX, innerY, innerW, innerH, 36 * exportScale);
        ctx.stroke();
        ctx.restore();
      } else if (isPolaroid) {
        ctx.strokeStyle = '#3A2520';
        ctx.lineWidth = Math.max(1.5, 3.5 * exportScale);
        ctx.strokeRect(innerX, innerY, innerW, innerH);

        const label = caption.trim() || nickname.trim() || 'ChibiCharla';
        ctx.fillStyle = '#3A2520';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${Math.round(30 * exportScale)}px ui-rounded, system-ui, sans-serif`;
        ctx.fillText(label.slice(0, 26), cw / 2, innerY + innerH + bottomPad * 0.44);
        ctx.fillStyle = '#784D46';
        ctx.font = `700 ${Math.round(14 * exportScale)}px ui-rounded, system-ui, sans-serif`;
        ctx.fillText('CHIBICHARLA CAFÉ', cw / 2, innerY + innerH + bottomPad * 0.78);
      } else if (frame === 'postcard') {
        ctx.strokeStyle = '#3A2520';
        ctx.lineWidth = Math.max(1.5, 3 * exportScale);
        ctx.strokeRect(innerX, innerY, innerW, innerH);
        const label = caption.trim();
        if (label) {
          ctx.save();
          ctx.fillStyle = 'rgba(255, 250, 242, 0.92)';
          ctx.strokeStyle = '#3A2520';
          ctx.lineWidth = Math.max(1.5, 3 * exportScale);
          const pillW = Math.min(innerW * 0.84, Math.max(180, label.length * 18) * exportScale);
          const pillH = 44 * exportScale;
          const px = cw / 2 - pillW / 2;
          const py = innerY + innerH - pillH - 14 * exportScale;
          ctx.beginPath();
          ctx.roundRect(px, py, pillW, pillH, 14 * exportScale);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#3A2520';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `800 ${Math.round(20 * exportScale)}px ui-rounded, system-ui, sans-serif`;
          ctx.fillText(label.slice(0, 26), cw / 2, py + pillH / 2 + 1 * exportScale);
          ctx.restore();
        }
      }
    },
    [bg, frame, crop, pose, facing, drinkId, caption, nickname]
  );

  useEffect(() => {
    if (!open || !previewSheet || !previewRef.current) return;
    renderBoothCanvas(previewRef.current, previewSheet, 1);
  }, [open, previewSheet, renderBoothCanvas]);

  const handleRandomDrink = () => {
    const picked = pickRandomCafeDrink(drinkId);
    setDrinkId(picked.id);
    soundFx.playPop();
  };

  const handleCapture = async () => {
    if (saving) return;
    setSaving(true);
    setFlashing(true);
    soundFx.playShutter();
    window.setTimeout(() => setFlashing(false), 260);

    try {
      const fullSheet = baker.bake(appearance, FULL_SHEET_SPEC);
      const exportCanvas = document.createElement('canvas');
      renderBoothCanvas(exportCanvas, fullSheet, 2);

      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const safeName = (nickname.trim() || 'chibi')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-');
        a.download = `chibicharla-${safeName}-${bg === 'transparent' ? 'clear' : frame}.png`;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setNotice(bg === 'transparent' ? 'Saved transparent PNG!' : 'Saved photo snapshot!');
        window.setTimeout(() => setNotice(null), 2200);
      }
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const currentDrink = getCafeDrinkById(drinkId);

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--marino-profundo)]/65 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-booth-title"
    >
      <div className="w-full max-w-4xl max-h-[92dvh] rounded-3xl bg-[var(--papel)] border-[3px] border-[var(--contorno)] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="shrink-0 px-4 py-3 bg-[var(--marino)] text-[var(--papel)] border-b-2 border-[var(--contorno)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Camera className="w-5 h-5 text-[var(--mostaza)] shrink-0" />
            <div className="min-w-0">
              <h2
                id="photo-booth-title"
                className="text-base sm:text-lg font-extrabold truncate leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Chibi Photo Booth
              </h2>
              <p className="text-[11px] sm:text-xs text-[var(--lavanda)] truncate">
                Capture &amp; frame your chibi · save transparent or patterned PNG
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cc-btn cc-btn-ghost cc-btn-icon text-[var(--papel)]"
            aria-label="Close photo booth"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden cc-scroll">
          {/* Preview Stage */}
          <div className="shrink-0 lg:flex-1 p-4 sm:p-5 bg-[var(--papel-sombra)] border-b-2 lg:border-b-0 lg:border-r-2 border-[var(--contorno)] flex flex-col items-center justify-center gap-3 relative">
            <div
              className="relative max-w-[300px] sm:max-w-[340px] w-full rounded-2xl overflow-hidden shadow-lg border-2 border-[var(--contorno)]/25 flex items-center justify-center"
              style={
                bg === 'transparent'
                  ? {
                      backgroundImage:
                        'linear-gradient(45deg, #e7dfd4 25%, transparent 25%), linear-gradient(-45deg, #e7dfd4 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e7dfd4 75%), linear-gradient(-45deg, transparent 75%, #e7dfd4 75%)',
                      backgroundSize: '20px 20px',
                      backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                      backgroundColor: '#fffaf2',
                    }
                  : undefined
              }
            >
              <canvas
                ref={previewRef}
                className="w-full h-auto block"
                aria-label="Photo booth snapshot preview"
              />
              {flashing && (
                <div
                  className="pointer-events-none absolute inset-0 bg-[#FFFAF2] opacity-85 transition-opacity duration-200"
                  aria-hidden="true"
                />
              )}
            </div>

            {notice && (
              <div className="px-3 py-1 rounded-lg bg-[var(--marino)] text-[var(--papel)] text-xs font-bold shadow-sm">
                {notice}
              </div>
            )}

            <button
              type="button"
              onClick={handleCapture}
              disabled={saving}
              className="cc-btn cc-btn-primary text-sm w-full max-w-[300px]"
            >
              <Download className="w-4 h-4" />
              <span>{saving ? 'Capturing…' : 'Save Snapshot PNG'}</span>
            </button>
          </div>

          {/* Controls Panel */}
          <div className="lg:w-[340px] shrink-0 p-4 sm:p-5 flex flex-col gap-4 lg:overflow-y-auto cc-scroll">
            {/* Backdrop */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-extrabold text-[var(--contorno)] uppercase tracking-wide">
                Backdrop
              </span>
              <div className="grid grid-cols-3 gap-2">
                {BACKGROUNDS.map((item) => {
                  const active = bg === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setBg(item.id);
                        soundFx.playPop();
                      }}
                      className={`cc-btn min-h-[44px] px-2 rounded-xl border-2 text-xs font-bold flex items-center gap-1.5 ${
                        active
                          ? 'bg-[var(--lavanda)]/55 border-[var(--mostaza-sombra)] text-[var(--contorno)]'
                          : 'bg-[var(--papel-claro)] border-[var(--contorno)]/20 text-[var(--contorno-suave)]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-[var(--contorno)]/45 shrink-0"
                        style={
                          item.id === 'transparent'
                            ? {
                                backgroundImage:
                                  'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
                                backgroundSize: '8px 8px',
                                backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
                                backgroundColor: '#fff',
                              }
                            : { backgroundColor: item.swatch }
                        }
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Frame */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-extrabold text-[var(--contorno)] uppercase tracking-wide">
                Frame
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {FRAMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setFrame(item.id);
                      soundFx.playPop();
                    }}
                    className={`cc-btn min-h-[40px] px-2 rounded-xl border-2 text-xs font-bold ${
                      frame === item.id
                        ? 'bg-[var(--marino)] text-[var(--papel)] border-[var(--contorno)]'
                        : 'bg-[var(--papel-claro)] text-[var(--contorno-suave)] border-[var(--contorno)]/20'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Framing & Pose */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--contorno)] uppercase tracking-wide">
                  Pose & Framing
                </span>
                <div className="flex items-center gap-1">
                  {(['full', 'portrait'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setCrop(mode);
                        soundFx.playPop();
                      }}
                      className={`cc-btn min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold ${
                        crop === mode
                          ? 'bg-[var(--morado)] text-white'
                          : 'bg-[var(--papel-sombra)] text-[var(--contorno-suave)]'
                      }`}
                    >
                      {mode === 'full' ? 'Full' : 'Bust'}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setFacing((f) => (f === 'right' ? 'left' : 'right'));
                      soundFx.playPop();
                    }}
                    className="cc-btn cc-btn-soft min-h-[30px] min-w-[30px] px-1.5"
                    aria-label="Flip character"
                    title="Flip character"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POSES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPose(p.id);
                      soundFx.playPop();
                    }}
                    className={`cc-btn min-h-[38px] px-3 rounded-xl border text-xs font-bold ${
                      pose === p.id
                        ? 'bg-[var(--marino)] text-[var(--papel)] border-[var(--contorno)]'
                        : 'bg-[var(--papel-claro)] text-[var(--contorno-suave)] border-[var(--contorno)]/20'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Held Café Drink */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-extrabold text-[var(--contorno)] uppercase tracking-wide">
                Pixel Drink
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRandomDrink}
                  className="cc-btn cc-btn-soft flex-1 justify-center text-xs"
                >
                  <CupSoda className="w-4 h-4 text-[var(--morado)]" />
                  <span>{currentDrink ? `Swap: ${currentDrink.label}` : 'Random Café Drink'}</span>
                </button>
                {currentDrink && (
                  <button
                    type="button"
                    onClick={() => {
                      setDrinkId(null);
                      soundFx.playPop();
                    }}
                    className="cc-btn cc-btn-soft cc-btn-icon"
                    aria-label="Remove drink"
                    title="Remove drink"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Optional Caption */}
            {(frame === 'polaroid' || frame === 'postcard') && (
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-extrabold text-[var(--contorno)] uppercase tracking-wide">
                  Caption
                </span>
                <input
                  type="text"
                  maxLength={26}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write a cute caption…"
                  className="cc-input"
                />
              </label>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
