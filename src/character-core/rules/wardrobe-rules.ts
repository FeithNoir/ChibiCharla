import {
  type CharacterAppearance,
  type CharacterColors,
  type CharacterManifest,
  type SelectableCategory,
  PROTOCOL_CHARACTER_VERSION,
} from '../models/types';
import {
  CharacterAppearanceSchema,
  getItemById,
  getItemsForCategory,
} from '../manifest/manifest';
import {
  type ColorSlot,
  ORIGINAL_COLOR_ID,
  PALETTES_BY_SLOT,
  isValidColorId,
} from '../palette/color-palettes';

const COLOR_SLOTS: readonly ColorSlot[] = ['skin', 'hair', 'eyes', 'top', 'bottom', 'shoes'];

/**
 * Apply a curated color swatch selection to a character layer slot.
 * Passing 'original' removes the override so the original PNG shows untouched.
 */
export function applyColorSelection(
  current: CharacterAppearance,
  slot: ColorSlot,
  colorId: string,
  manifest: CharacterManifest
): CharacterAppearance {
  if (!isValidColorId(slot, colorId)) return current;
  const nextColors: CharacterColors = { ...(current.colors ?? {}) };
  if (colorId === ORIGINAL_COLOR_ID) {
    delete nextColors[slot];
  } else {
    nextColors[slot] = colorId;
  }
  const hasAny = Object.keys(nextColors).length > 0;
  return normalizeAppearance(
    {
      ...current,
      colors: hasAny ? nextColors : undefined,
    },
    manifest
  );
}

/**
 * Wardrobe Rules Engine (R1–R10)
 * - R1–R2: body, eyes, mouth are always present.
 * - R3–R4: top and bottom are mandatory in the public MVP room.
 * - R5: underwearBottom & underwearTop always render internally underneath.
 * - R6–R7: hair and shoes are optional (allowNone: true).
 * - R8–R9: tag/conflict schema supports future one-piece outfits clearing top/bottom.
 * - R10: Any invalid incoming appearance or unknown color ID normalizes safely to defaults.
 */
export function applyItemSelection(
  current: CharacterAppearance,
  category: SelectableCategory,
  itemId: string | null,
  manifest: CharacterManifest
): CharacterAppearance {
  const rule = manifest.categories[category];
  const next: CharacterAppearance = {
    ...current,
    v: PROTOCOL_CHARACTER_VERSION,
    colors: current.colors ? { ...current.colors } : undefined,
  };

  if (itemId === null) {
    if (!rule.allowNone) {
      return current;
    }
    if (category === 'hair') next.hair = null;
    if (category === 'shoes') next.shoes = null;
    return normalizeAppearance(next, manifest);
  }

  if (current[category] === itemId) {
    if (rule.allowNone) {
      if (category === 'hair') next.hair = null;
      if (category === 'shoes') next.shoes = null;
      return normalizeAppearance(next, manifest);
    }
    return current;
  }

  const candidate = getItemById(manifest, itemId);
  if (!candidate || candidate.category !== category) {
    return current;
  }

  if (candidate.conflictsWith.includes('onepiece')) {
    next.onepiece = null;
  }

  switch (category) {
    case 'eyes':
      next.eyes = candidate.id;
      break;
    case 'mouth':
      next.mouth = candidate.id;
      break;
    case 'hair':
      next.hair = candidate.id;
      break;
    case 'top':
      next.top = candidate.id;
      break;
    case 'bottom':
      next.bottom = candidate.id;
      break;
    case 'shoes':
      next.shoes = candidate.id;
      break;
  }

  return normalizeAppearance(next, manifest);
}

/**
 * R10: Normalize any untrusted or malformed appearance object to the closest
 * valid combination and allowlisted palette IDs.
 */
export function normalizeAppearance(
  raw: unknown,
  manifest: CharacterManifest
): CharacterAppearance {
  const defaults = manifest.defaults;
  const candidate = CharacterAppearanceSchema.safeParse(raw);

  const source = candidate.success
    ? candidate.data
    : typeof raw === 'object' && raw !== null
      ? (raw as Partial<Record<keyof CharacterAppearance, unknown>>)
      : {};

  const resolveRequired = (cat: 'eyes' | 'mouth' | 'top' | 'bottom'): string => {
    const val = source[cat];
    if (typeof val === 'string') {
      const item = getItemById(manifest, val);
      if (item && item.category === cat) return item.id;
    }
    const defItem = getItemById(manifest, defaults[cat]);
    if (defItem && defItem.category === cat) return defItem.id;
    return getItemsForCategory(manifest, cat)[0]?.id ?? defaults[cat];
  };

  const resolveOptional = (cat: 'hair' | 'shoes'): string | null => {
    const val = source[cat];
    if (val === null) return null;
    if (typeof val === 'string') {
      const item = getItemById(manifest, val);
      if (item && item.category === cat) return item.id;
    }
    return defaults[cat];
  };

  const rawColors =
    typeof source.colors === 'object' && source.colors !== null
      ? (source.colors as Partial<Record<ColorSlot, unknown>>)
      : null;

  const cleanColors: CharacterColors = {};
  if (rawColors) {
    for (const slot of COLOR_SLOTS) {
      const val = rawColors[slot];
      if (typeof val === 'string' && val !== ORIGINAL_COLOR_ID && isValidColorId(slot, val)) {
        cleanColors[slot] = val;
      }
    }
  }

  const normalized: CharacterAppearance = {
    v: PROTOCOL_CHARACTER_VERSION,
    eyes: resolveRequired('eyes'),
    mouth: resolveRequired('mouth'),
    top: resolveRequired('top'),
    bottom: resolveRequired('bottom'),
    hair: resolveOptional('hair'),
    shoes: resolveOptional('shoes'),
  };

  if (Object.keys(cleanColors).length > 0) {
    normalized.colors = cleanColors;
  }

  return normalized;
}

export function appearanceKey(appearance: CharacterAppearance): string {
  const c = appearance.colors ?? {};
  const colorPart = COLOR_SLOTS.map((slot) => `${slot}:${c[slot] ?? 'o'}`).join(',');
  return [
    `v${appearance.v}`,
    appearance.hair ?? 'none',
    appearance.eyes,
    appearance.mouth,
    appearance.top,
    appearance.bottom,
    appearance.shoes ?? 'bare',
    colorPart,
  ].join('|');
}

export function randomizeAppearance(manifest: CharacterManifest): CharacterAppearance {
  const pickRequired = (cat: 'eyes' | 'mouth' | 'top' | 'bottom') => {
    const items = getItemsForCategory(manifest, cat);
    return items[Math.floor(Math.random() * items.length)].id;
  };
  const pickOptional = (cat: 'hair' | 'shoes', noneChance = 0.2) => {
    if (Math.random() < noneChance) return null;
    const items = getItemsForCategory(manifest, cat);
    return items[Math.floor(Math.random() * items.length)].id;
  };
  const pickColor = (slot: ColorSlot, originalChance = 0.25): string | undefined => {
    if (Math.random() < originalChance) return undefined;
    const list = PALETTES_BY_SLOT[slot];
    const picked = list[Math.floor(Math.random() * list.length)].id;
    return picked === ORIGINAL_COLOR_ID ? undefined : picked;
  };

  return normalizeAppearance(
    {
      v: PROTOCOL_CHARACTER_VERSION,
      eyes: pickRequired('eyes'),
      mouth: pickRequired('mouth'),
      top: pickRequired('top'),
      bottom: pickRequired('bottom'),
      hair: pickOptional('hair', 0.1),
      shoes: pickOptional('shoes', 0.18),
      colors: {
        skin: pickColor('skin', 0.2),
        hair: pickColor('hair', 0.3),
        eyes: pickColor('eyes', 0.35),
        top: pickColor('top', 0.25),
        bottom: pickColor('bottom', 0.3),
        shoes: pickColor('shoes', 0.4),
      },
    },
    manifest
  );
}
