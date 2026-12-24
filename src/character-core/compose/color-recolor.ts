import { type ColorSlot, type ColorSwatch } from '../palette/color-palettes';

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return [0, 0, l];
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    case bn:
      h = (rn - gn) / d + 4;
      break;
  }
  return [h / 6, s, l];
}

function hueToRgb(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, h) * 255),
    Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  ];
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
 * Selective per-pixel recoloring executed strictly on an in-memory canvas copy
 * (originals in public/assets remain untouched).
 *
 * Preserves:
 * - Warm espresso ink outlines (#3A2520) via low-luminance threshold per layer
 * - Eye sclera, bright highlights, and catchlights via high-luminance / low-saturation mask
 * - White blouse collars, hoodie drawstrings, and sneaker soles on clothing/shoes
 * - Natural cel-shading contrast by shifting around each sheet's baseline lightness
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
  const ctx = out.getContext('2d');
  if (!ctx) return sourceCanvas;

  ctx.drawImage(sourceCanvas, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  const [tr, tg, tb] = hexToRgb(swatch.hex);
  const [targetH, targetS, targetL] = rgbToHsl(tr, tg, tb);
  const useTargetL = swatch.targetLightness ?? targetL;
  const useTargetS = swatch.saturation ?? targetS;
  const baseStrength = swatch.strength ?? 1;

  // Baseline mid-luminance calibrated from the real PNG sprite sheets
  let refL = 0.52;
  if (slot === 'skin') refL = 0.84;
  else if (slot === 'hair') refL = itemId === 'hair-3' ? 0.38 : itemId === 'hair-2' ? 0.76 : 0.65;
  else if (slot === 'top') refL = itemId === 'top-1' ? 0.72 : 0.5;
  else if (slot === 'bottom') refL = itemId === 'bottom-1' ? 0.32 : 0.37;
  else if (slot === 'shoes') refL = itemId === 'shoes-1' ? 0.34 : 0.39;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a <= 8) continue;

    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const [, s, l] = rgbToHsl(r, g, b);

    let weight = 0;

    if (slot === 'skin') {
      // Preserve crisp brown outlines (L < 0.30) smoothly
      if (l < 0.28) continue;
      weight = l < 0.38 ? (l - 0.28) / 0.1 : 1;
      // Preserve delicate warm blush contrast slightly by blending saturation
      const deltaL = l - refL;
      // Compress highlights gently for darker skin tones so they stay rich & velvety
      const lumScale = useTargetL < 0.55 ? 0.72 : 0.92;
      const newL = clamp01(useTargetL + deltaL * lumScale);
      const newS = clamp01(s * 0.3 + useTargetS * 0.7);
      const [nr, ng, nb] = hslToRgb(targetH, newS, newL);
      const k = weight * baseStrength;
      d[i] = Math.round(r + (nr - r) * k);
      d[i + 1] = Math.round(g + (ng - g) * k);
      d[i + 2] = Math.round(b + (nb - b) * k);
      continue;
    }

    if (slot === 'eyes') {
      // Strictly preserve dark lashes/brows/pupil AND pure white sclera/catchlights
      if (l < 0.25 || l > 0.78) continue;
      // Filter low-saturation neutral sclera shadows
      if (s < 0.22) continue;
      const darkFade = l < 0.32 ? (l - 0.25) / 0.07 : 1;
      const brightFade = l > 0.7 ? (0.78 - l) / 0.08 : 1;
      const satFade = s < 0.3 ? (s - 0.22) / 0.08 : 1;
      weight = darkFade * brightFade * satFade * baseStrength;
      if (weight <= 0.01) continue;

      const newS = clamp01(s * 0.35 + useTargetS * 0.65);
      const newL = clamp01(l + (useTargetL - 0.5) * 0.22);
      const [nr, ng, nb] = hslToRgb(targetH, newS, newL);
      d[i] = Math.round(r + (nr - r) * weight);
      d[i + 1] = Math.round(g + (ng - g) * weight);
      d[i + 2] = Math.round(b + (nb - b) * weight);
      continue;
    }

    if (slot === 'hair') {
      // Preserve crisp dark hair outlines
      const outlineCut = itemId === 'hair-3' ? 0.19 : 0.22;
      if (l < outlineCut) continue;
      weight = l < outlineCut + 0.08 ? (l - outlineCut) / 0.08 : 1;
      // Keep glossy anime highlight sparkles bright instead of muddy
      const isGloss = l > 0.87 && s < 0.2;
      const deltaL = l - refL;
      const newL = clamp01(
        isGloss ? Math.max(useTargetL + 0.24, Math.min(0.92, l)) : useTargetL + deltaL * 0.85
      );
      const newS = isGloss ? useTargetS * 0.4 : clamp01(s * 0.2 + useTargetS * 0.8);
      const [nr, ng, nb] = hslToRgb(targetH, newS, newL);
      const k = weight * (isGloss ? 0.65 : baseStrength);
      d[i] = Math.round(r + (nr - r) * k);
      d[i + 1] = Math.round(g + (ng - g) * k);
      d[i + 2] = Math.round(b + (nb - b) * k);
      continue;
    }

    if (slot === 'top') {
      // Preserve crisp dark outlines
      if (l < 0.22) continue;
      // Preserve white blouse collar/buttons (top-1) and cream drawstrings (top-2)
      if (itemId === 'top-1' && l > 0.84 && s < 0.2) continue;
      if (itemId === 'top-2' && l > 0.72 && s < 0.25) continue;
      weight = l < 0.29 ? (l - 0.22) / 0.07 : 1;
      const deltaL = l - refL;
      const newL = clamp01(useTargetL + deltaL * 0.86);
      const newS = clamp01(s * 0.2 + useTargetS * 0.8);
      const [nr, ng, nb] = hslToRgb(targetH, newS, newL);
      const k = weight * baseStrength;
      d[i] = Math.round(r + (nr - r) * k);
      d[i + 1] = Math.round(g + (ng - g) * k);
      d[i + 2] = Math.round(b + (nb - b) * k);
      continue;
    }

    if (slot === 'bottom') {
      if (l < 0.19) continue;
      weight = l < 0.26 ? (l - 0.19) / 0.07 : 1;
      const deltaL = l - refL;
      const newL = clamp01(useTargetL + deltaL * 0.88);
      const newS = clamp01(s * 0.2 + useTargetS * 0.8);
      const [nr, ng, nb] = hslToRgb(targetH, newS, newL);
      const k = weight * baseStrength;
      d[i] = Math.round(r + (nr - r) * k);
      d[i + 1] = Math.round(g + (ng - g) * k);
      d[i + 2] = Math.round(b + (nb - b) * k);
      continue;
    }

    if (slot === 'shoes') {
      if (l < 0.2) continue;
      // Preserve crisp white rubber soles & laces on navy canvas sneakers
      if (itemId === 'shoes-1' && l > 0.74 && s < 0.26) continue;
      weight = l < 0.27 ? (l - 0.2) / 0.07 : 1;
      const deltaL = l - refL;
      const newL = clamp01(useTargetL + deltaL * 0.88);
      const newS = clamp01(s * 0.2 + useTargetS * 0.8);
      const [nr, ng, nb] = hslToRgb(targetH, newS, newL);
      const k = weight * baseStrength;
      d[i] = Math.round(r + (nr - r) * k);
      d[i + 1] = Math.round(g + (ng - g) * k);
      d[i + 2] = Math.round(b + (nb - b) * k);
    }
  }

  ctx.putImageData(img, 0, 0);
  return out;
}
