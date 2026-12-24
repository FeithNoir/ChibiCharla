import { type ColorSlot, type ColorSwatch } from '../palette/color-palettes';

function hueToRgbChannel(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  else if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 0.5) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Allocation-free selective per-pixel HSL recoloring executed strictly on an
 * in-memory canvas copy (originals in public/assets remain untouched).
 * Eliminates per-pixel array allocations to keep swatch switching instant on
 * mobile & desktop (zero GC stutter across ~1M pixels per half-size sheet).
 */
export function applySelectiveRecolor(
  sourceCanvas: HTMLCanvasElement,
  slot: ColorSlot,
  swatch: ColorSwatch,
  itemId?: string
): HTMLCanvasElement {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return sourceCanvas;

  ctx.drawImage(sourceCanvas, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  const [tr, tg, tb] = hexToRgb(swatch.hex);
  const trn = tr / 255;
  const tgn = tg / 255;
  const tbn = tb / 255;
  const tmax = Math.max(trn, tgn, tbn);
  const tmin = Math.min(trn, tgn, tbn);
  const targetL = (tmax + tmin) * 0.5;
  const td = tmax - tmin;
  const targetS =
    td === 0 ? 0 : targetL > 0.5 ? td / (2 - tmax - tmin) : td / (tmax + tmin);
  let targetH = 0;
  if (td !== 0) {
    if (tmax === trn) targetH = ((tgn - tbn) / td + (tgn < tbn ? 6 : 0)) / 6;
    else if (tmax === tgn) targetH = ((tbn - trn) / td + 2) / 6;
    else targetH = ((trn - tgn) / td + 4) / 6;
  }

  const useTargetL = swatch.targetLightness ?? targetL;
  const useTargetS = swatch.saturation ?? targetS;
  const baseStrength = swatch.strength ?? 1;

  // Baseline mid-luminance calibrated from the real PNG sprite sheets
  let refL = 0.52;
  if (slot === 'skin') refL = 0.84;
  else if (slot === 'hair')
    refL =
      itemId === 'hair-3'
        ? 0.38
        : itemId === 'hair-2'
          ? 0.76
          : itemId === 'hair-6'
            ? 0.29
            : 0.65;
  else if (slot === 'onepiece') refL = 0.86;
  else if (slot === 'top')
    refL = itemId === 'top-1' ? 0.72 : itemId === 'top-3' ? 0.21 : itemId === 'top-4' ? 0.86 : 0.5;
  else if (slot === 'bottom')
    refL =
      itemId === 'bottom-1'
        ? 0.32
        : itemId === 'bottom-3'
          ? 0.18
          : itemId === 'bottom-4'
            ? 0.28
            : 0.37;
  else if (slot === 'underwearBottom') refL = itemId === 'underwear-bottom-2' ? 0.34 : 0.78;
  else if (slot === 'shoes') refL = itemId === 'shoes-1' ? 0.34 : itemId === 'shoes-6' ? 0.14 : 0.39;
  else if (slot === 'head') refL = itemId === 'head-2' ? 0.8 : itemId === 'head-3' ? 0.25 : 0.82;
  else if (slot === 'hands') refL = 0.8;

  const hairOutlineCut = itemId === 'hair-6' ? 0.14 : itemId === 'hair-3' ? 0.19 : 0.22;
  const isSkin = slot === 'skin';
  const isEyes = slot === 'eyes';
  const isHair = slot === 'hair';
  const isOnePiece = slot === 'onepiece';
  const isTop = slot === 'top';
  const isBottom = slot === 'bottom';
  const isUnderwearBottom = slot === 'underwearBottom';
  const isShoes = slot === 'shoes';
  const isHead = slot === 'head';
  const isHands = slot === 'hands';
  const isHair6 = itemId === 'hair-6';
  const isTop1 = itemId === 'top-1';
  const isTop2 = itemId === 'top-2';
  const isTop3 = itemId === 'top-3';
  const isTop4 = itemId === 'top-4';
  const isBottom3 = itemId === 'bottom-3';
  const isBottom4 = itemId === 'bottom-4';
  const isHead2 = itemId === 'head-2';
  const isHead3 = itemId === 'head-3';
  const isShoes1 = itemId === 'shoes-1';
  const isShoes6 = itemId === 'shoes-6';
  const minMaxC =
    isShoes6
      ? 20
      : isTop3 || isBottom3 || isBottom4 || isHair6 || isUnderwearBottom
        ? 28
        : isTop4 || isHead || isHands || isOnePiece
          ? 36
          : 52;
  const skinLumScale = useTargetL < 0.55 ? 0.72 : 0.92;
  const inv255 = 1 / 255;
  const len = d.length;

  for (let i = 0; i < len; i += 4) {
    if (d[i + 3] <= 8) continue;

    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];

    // Fast integer early-out for crisp dark ink outlines
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    if (maxC < minMaxC) continue;

    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    const sumC = maxC + minC;
    const l = sumC * 0.5 * inv255;
    const diffC = maxC - minC;
    const s =
      diffC === 0
        ? 0
        : l > 0.5
          ? diffC / (510 - sumC)
          : diffC / sumC;

    let weight = 0;
    let newL = l;
    let newS = s;

    if (isSkin) {
      if (l < 0.28) continue;
      weight = (l < 0.38 ? (l - 0.28) * 10 : 1) * baseStrength;
      newL = clamp01(useTargetL + (l - refL) * skinLumScale);
      newS = clamp01(s * 0.3 + useTargetS * 0.7);
    } else if (isEyes) {
      if (l < 0.25 || l > 0.78 || s < 0.22) continue;
      const darkFade = l < 0.32 ? (l - 0.25) / 0.07 : 1;
      const brightFade = l > 0.7 ? (0.78 - l) / 0.08 : 1;
      const satFade = s < 0.3 ? (s - 0.22) / 0.08 : 1;
      weight = darkFade * brightFade * satFade * baseStrength;
      if (weight <= 0.01) continue;
      newS = clamp01(s * 0.35 + useTargetS * 0.65);
      newL = clamp01(l + (useTargetL - 0.5) * 0.22);
    } else if (isHair) {
      if (l < hairOutlineCut) continue;
      const w = l < hairOutlineCut + 0.08 ? (l - hairOutlineCut) / 0.08 : 1;
      const isGloss = l > 0.87 && s < 0.2;
      newL = clamp01(
        isGloss ? Math.max(useTargetL + 0.24, Math.min(0.92, l)) : useTargetL + (l - refL) * 0.85
      );
      newS = isGloss ? useTargetS * 0.4 : clamp01(s * 0.2 + useTargetS * 0.8);
      weight = w * (isGloss ? 0.65 : baseStrength);
    } else if (isOnePiece) {
      // Preserve crisp black outlines; tint white halter dress & soft shading smoothly
      if (l < 0.14) continue;
      weight = (l < 0.2 ? (l - 0.14) / 0.06 : 1) * baseStrength;
      newL = clamp01(useTargetL + (l - refL) * 0.85);
      newS = clamp01(s * 0.2 + useTargetS * 0.8);
    } else if (isTop) {
      if (isTop3) {
        // Preserve pure black ink outlines and crisp white maid blouse & ruffled cuffs
        if (l < 0.1 || (l > 0.68 && s < 0.25)) continue;
        weight = (l < 0.15 ? (l - 0.1) / 0.05 : 1) * baseStrength;
        newL = clamp01(useTargetL + (l - refL) * 0.9);
        newS = clamp01(s * 0.15 + useTargetS * 0.85);
      } else if (isTop4) {
        // Preserve pure black outlines and the burgundy ribbon bow
        if (l < 0.14) continue;
        if (s > 0.28 && r > g + 24 && r > b + 20) continue;
        weight = (l < 0.2 ? (l - 0.14) / 0.06 : 1) * baseStrength;
        newL = clamp01(useTargetL + (l - refL) * 0.85);
        newS = clamp01(s * 0.2 + useTargetS * 0.8);
      } else {
        if (l < 0.22) continue;
        if (isTop1 && l > 0.84 && s < 0.2) continue;
        if (isTop2 && l > 0.72 && s < 0.25) continue;
        weight = (l < 0.29 ? (l - 0.22) / 0.07 : 1) * baseStrength;
        newL = clamp01(useTargetL + (l - refL) * 0.86);
        newS = clamp01(s * 0.2 + useTargetS * 0.8);
      }
    } else if (isBottom) {
      if (isBottom3) {
        // Preserve pure black ink outlines and crisp white maid apron & lace trim
        if (l < 0.09 || (l > 0.7 && s < 0.26)) continue;
        weight = (l < 0.14 ? (l - 0.09) / 0.05 : 1) * baseStrength;
        newL = clamp01(useTargetL + (l - refL) * 0.92);
        newS = clamp01(s * 0.15 + useTargetS * 0.85);
      } else if (isBottom4) {
        if (l < 0.1) continue;
        weight = (l < 0.15 ? (l - 0.1) / 0.05 : 1) * baseStrength;
        newL = clamp01(useTargetL + (l - refL) * 0.88);
        newS = clamp01(s * 0.15 + useTargetS * 0.85);
      } else {
        if (l < 0.19) continue;
        weight = (l < 0.26 ? (l - 0.19) / 0.07 : 1) * baseStrength;
        newL = clamp01(useTargetL + (l - refL) * 0.88);
        newS = clamp01(s * 0.2 + useTargetS * 0.8);
      }
    } else if (isUnderwearBottom) {
      if (l < 0.12) continue;
      weight = (l < 0.18 ? (l - 0.12) / 0.06 : 1) * baseStrength;
      newL = clamp01(useTargetL + (l - refL) * 0.85);
      newS = clamp01(s * 0.2 + useTargetS * 0.8);
    } else if (isShoes) {
      if (isShoes6) {
        if (l < 0.05) continue;
        weight = (l < 0.1 ? (l - 0.05) / 0.05 : 1) * baseStrength;
        newL = clamp01(useTargetL + (l - refL) * 0.85);
        newS = clamp01(s * 0.15 + useTargetS * 0.85);
      } else {
        if (l < 0.2) continue;
        if (isShoes1 && l > 0.74 && s < 0.26) continue;
        weight = (l < 0.27 ? (l - 0.2) / 0.07 : 1) * baseStrength;
        newL = clamp01(useTargetL + (l - refL) * 0.88);
        newS = clamp01(s * 0.2 + useTargetS * 0.8);
      }
    } else if (isHead || isHands) {
      // Preserve dark ink outlines; head-2 keeps coral ribbon; head-3 keeps translucent lenses clear
      if (l < 0.14) continue;
      if (isHead2 && s > 0.38 && r > g + 40 && r > b + 40) continue;
      if (isHead3 && l > 0.72 && s < 0.22) continue;
      weight = (l < 0.2 ? (l - 0.14) / 0.06 : 1) * baseStrength;
      newL = clamp01(useTargetL + (l - refL) * 0.85);
      newS = clamp01(s * 0.2 + useTargetS * 0.8);
    } else {
      continue;
    }

    let nr: number;
    let ng: number;
    let nb: number;
    if (newS === 0) {
      const v = newL * 255;
      nr = v;
      ng = v;
      nb = v;
    } else {
      const q = newL < 0.5 ? newL * (1 + newS) : newL + newS - newL * newS;
      const p = 2 * newL - q;
      nr = hueToRgbChannel(p, q, targetH + 1 / 3) * 255;
      ng = hueToRgbChannel(p, q, targetH) * 255;
      nb = hueToRgbChannel(p, q, targetH - 1 / 3) * 255;
    }

    d[i] = (r + (nr - r) * weight + 0.5) | 0;
    d[i + 1] = (g + (ng - g) * weight + 0.5) | 0;
    d[i + 2] = (b + (nb - b) * weight + 0.5) | 0;
  }

  ctx.putImageData(img, 0, 0);
  return out;
}
