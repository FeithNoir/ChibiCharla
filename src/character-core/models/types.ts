export const PROTOCOL_CHARACTER_VERSION = 1 as const;

export type LayerCategory =
  | 'body'
  | 'underwearBottom'
  | 'underwearTop'
  | 'bottom'
  | 'shoes'
  | 'onepiece'
  | 'top'
  | 'hands'
  | 'eyes'
  | 'mouth'
  | 'hair'
  | 'head';

export type SelectableCategory =
  | 'hair'
  | 'head'
  | 'eyes'
  | 'mouth'
  | 'onepiece'
  | 'top'
  | 'hands'
  | 'bottom'
  | 'underwearBottom'
  | 'shoes';

export type AnimationState = 'idle' | 'walk' | 'wave' | 'celebrate' | 'sit';

/**
 * Z-Order spaced in increments of 10 so future layers
 * (hair-back, stockings, hats, accessories) insert without renumbering.
 */
export const LAYER_ORDER: Record<LayerCategory, number> = {
  body: 0,
  underwearBottom: 10,
  underwearTop: 20,
  bottom: 30,
  shoes: 40,
  onepiece: 45,
  top: 50,
  hands: 55,
  eyes: 60,
  mouth: 70,
  hair: 80,
  head: 90,
};

export const ORDERED_LAYERS: readonly LayerCategory[] = (
  Object.entries(LAYER_ORDER) as Array<[LayerCategory, number]>
)
  .sort((a, b) => a[1] - b[1])
  .map(([layer]) => layer);

export interface SpriteGridSpec {
  cols: 6;
  rows: 4;
  width: number;
  height: number;
  frameWidth: number;
  frameHeight: number;
  footOffsetY: number;
}

/** Canonical full-resolution contract shared with Woodheart Cafe. */
export const FULL_SHEET_SPEC: SpriteGridSpec = {
  cols: 6,
  rows: 4,
  width: 2688,
  height: 1512,
  frameWidth: 448,
  frameHeight: 378,
  footOffsetY: 364,
};

/** Half-size room & mobile sheet for fast baking and low memory. */
export const HALF_SHEET_SPEC: SpriteGridSpec = {
  cols: 6,
  rows: 4,
  width: 1344,
  height: 756,
  frameWidth: 224,
  frameHeight: 189,
  footOffsetY: 182,
};

export interface ManifestItemFrameTransform {
  /** Scale factor applied around each frame's visible bounding-box center (1 = unchanged). */
  scale: number;
  /** Optional horizontal nudge in logical 448×378 frame coordinates. */
  offsetX?: number;
  /** Optional vertical nudge in logical 448×378 frame coordinates. */
  offsetY?: number;
}

export interface ManifestItem {
  id: string;
  label: string;
  category: LayerCategory;
  assetKey: string;
  /** Optional real sprite-sheet URL served from /public/assets (falls back to procedural sheet on error). */
  assetUrl?: string;
  /** Optional per-frame scale & offset fix applied strictly in memory when baking/rendering. */
  frameTransform?: ManifestItemFrameTransform;
  colorSwatch: string;
  tags: string[];
  conflictsWith: string[];
  description?: string;
}

export interface CategoryRuleConfig {
  required: boolean;
  selectable: boolean;
  allowNone: boolean;
  label: string;
}

export interface CharacterManifest {
  version: number;
  grid: SpriteGridSpec;
  categories: Record<LayerCategory, CategoryRuleConfig>;
  items: ManifestItem[];
  defaults: CharacterAppearance;
}

import { type ColorSlot } from '../palette/color-palettes';

export type CharacterColors = Partial<Record<ColorSlot, string>>;

/** Plain versioned JSON IDs — the only appearance data sent over the network. */
export interface CharacterAppearance {
  v: 1;
  eyes: string;
  mouth: string;
  hair: string | null;
  head?: string | null;
  top: string;
  hands?: string | null;
  bottom: string;
  underwearBottom?: string;
  shoes: string | null;
  onepiece?: string | null;
  colors?: CharacterColors;
}

export interface BakedCharacterSheet {
  key: string;
  width: number;
  height: number;
  cols: 6;
  rows: 4;
  frameWidth: number;
  frameHeight: number;
  footOffsetY: number;
  canvas: HTMLCanvasElement;
  appearance: CharacterAppearance;
  layerCount: number;
  bakedAtMs: number;
}

export interface FrameRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  row: number;
  col: number;
}
