export type ColorSlot = 'skin' | 'hair' | 'eyes' | 'onepiece' | 'top' | 'bottom' | 'underwearBottom' | 'shoes' | 'hands' | 'head';

export interface ColorSwatch {
  id: string;
  label: string;
  /** Hex preview shown on the swatch button (and target color for recoloring). */
  hex: string;
  /** Optional target lightness adjustment (0..1) for luminance-preserving skin/hair ramps. */
  targetLightness?: number;
  /** Target saturation multiplier or absolute saturation (0..1). */
  saturation?: number;
  /** Blend intensity (0..1). Default 1.0 */
  strength?: number;
}

export const ORIGINAL_COLOR_ID = 'original';

/**
 * Curated Woodheart Cafe palettes matching the warm storybook ink (#3A2520),
 * paper (#FBF3E7), mustard (#E3A642), olive (#78815A), lavender (#C1C4E8),
 * and navy (#303551) aesthetic.
 */
export const SKIN_PALETTES: readonly ColorSwatch[] = [
  { id: ORIGINAL_COLOR_ID, label: 'Original', hex: '#FADFC9' },
  { id: 'porcelain', label: 'Porcelain', hex: '#FCECE4', targetLightness: 0.9, saturation: 0.45 },
  { id: 'peach', label: 'Warm Peach', hex: '#F6CCB0', targetLightness: 0.81, saturation: 0.72 },
  { id: 'honey', label: 'Honey', hex: '#E3B084', targetLightness: 0.71, saturation: 0.62 },
  { id: 'golden', label: 'Golden Tan', hex: '#CE9263', targetLightness: 0.6, saturation: 0.56 },
  { id: 'caramel', label: 'Caramel', hex: '#AE7349', targetLightness: 0.49, saturation: 0.46 },
  { id: 'cocoa', label: 'Cocoa', hex: '#865336', targetLightness: 0.39, saturation: 0.42 },
  { id: 'espresso', label: 'Espresso', hex: '#633C29', targetLightness: 0.31, saturation: 0.38 },
];

export const HAIR_PALETTES: readonly ColorSwatch[] = [
  { id: ORIGINAL_COLOR_ID, label: 'Original', hex: '#E8B85B' },
  { id: 'espresso', label: 'Espresso', hex: '#4A3128', targetLightness: 0.29, saturation: 0.32 },
  { id: 'chestnut', label: 'Chestnut', hex: '#7C4B34', targetLightness: 0.38, saturation: 0.44 },
  { id: 'honey', label: 'Honey Gold', hex: '#DFAA4F', targetLightness: 0.62, saturation: 0.68 },
  { id: 'strawberry', label: 'Strawberry', hex: '#D97B6C', targetLightness: 0.62, saturation: 0.58 },
  { id: 'silver', label: 'Pearl Silver', hex: '#C6CBD6', targetLightness: 0.78, saturation: 0.12 },
  { id: 'lavender', label: 'Plum Mist', hex: '#7D6393', targetLightness: 0.48, saturation: 0.28 },
  { id: 'sage', label: 'Matcha Sage', hex: '#6E8564', targetLightness: 0.48, saturation: 0.25 },
  { id: 'navy', label: 'Midnight Navy', hex: '#384468', targetLightness: 0.34, saturation: 0.32 },
  { id: 'black', label: 'Ink Black', hex: '#2B2B30', targetLightness: 0.22, saturation: 0.08 },
];

export const EYE_PALETTES: readonly ColorSwatch[] = [
  { id: ORIGINAL_COLOR_ID, label: 'Original', hex: '#8C6239' },
  { id: 'amber', label: 'Amber Tea', hex: '#C47F35', saturation: 0.65 },
  { id: 'chestnut', label: 'Chestnut', hex: '#6E4530', saturation: 0.46 },
  { id: 'rose', label: 'Berry Rose', hex: '#B4566D', saturation: 0.45 },
  { id: 'violet', label: 'Iris Violet', hex: '#755B94', saturation: 0.38 },
  { id: 'sky', label: 'Window Sky', hex: '#5482AE', saturation: 0.45 },
  { id: 'matcha', label: 'Matcha', hex: '#688754', saturation: 0.36 },
  { id: 'slate', label: 'Storm Slate', hex: '#5A6778', saturation: 0.22 },
];

export const CLOTHING_PALETTES: readonly ColorSwatch[] = [
  { id: ORIGINAL_COLOR_ID, label: 'Original', hex: '#C1C4E8' },
  { id: 'lavender', label: 'Lavender', hex: '#B3B7E4', targetLightness: 0.72, saturation: 0.42 },
  { id: 'mustard', label: 'Mustard', hex: '#E3A642', targetLightness: 0.56, saturation: 0.72 },
  { id: 'cream', label: 'Oat Cream', hex: '#E7DAC6', targetLightness: 0.78, saturation: 0.24 },
  { id: 'rose', label: 'Blush Rose', hex: '#D88580', targetLightness: 0.64, saturation: 0.48 },
  { id: 'terracotta', label: 'Terracotta', hex: '#B86446', targetLightness: 0.48, saturation: 0.46 },
  { id: 'olive', label: 'Olive', hex: '#78815A', targetLightness: 0.43, saturation: 0.24 },
  { id: 'sage', label: 'Soft Sage', hex: '#8FA286', targetLightness: 0.58, saturation: 0.22 },
  { id: 'navy', label: 'Cafe Navy', hex: '#373F63', targetLightness: 0.33, saturation: 0.32 },
  { id: 'plum', label: 'Fig Plum', hex: '#6D5278', targetLightness: 0.4, saturation: 0.26 },
  { id: 'espresso', label: 'Cocoa', hex: '#6B493A', targetLightness: 0.36, saturation: 0.32 },
  { id: 'black', label: 'Ink Black', hex: '#2B2B30', targetLightness: 0.21, saturation: 0.08 },
];

export const PALETTES_BY_SLOT: Record<ColorSlot, readonly ColorSwatch[]> = {
  skin: SKIN_PALETTES,
  hair: HAIR_PALETTES,
  eyes: EYE_PALETTES,
  onepiece: CLOTHING_PALETTES,
  top: CLOTHING_PALETTES,
  bottom: CLOTHING_PALETTES,
  underwearBottom: CLOTHING_PALETTES,
  shoes: CLOTHING_PALETTES,
  hands: CLOTHING_PALETTES,
  head: CLOTHING_PALETTES,
};

export function getColorSwatch(slot: ColorSlot, colorId: string | null | undefined): ColorSwatch | null {
  if (!colorId || colorId === ORIGINAL_COLOR_ID) return null;
  return PALETTES_BY_SLOT[slot].find((s) => s.id === colorId) ?? null;
}

export function isValidColorId(slot: ColorSlot, colorId: string | null | undefined): boolean {
  if (!colorId || colorId === ORIGINAL_COLOR_ID) return true;
  return PALETTES_BY_SLOT[slot].some((s) => s.id === colorId);
}
