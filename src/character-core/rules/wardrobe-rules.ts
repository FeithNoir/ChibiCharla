import {
  type CharacterAppearance,
  type CharacterManifest,
  type SelectableCategory,
  PROTOCOL_CHARACTER_VERSION,
} from '../models/types';
import {
  CharacterAppearanceSchema,
  getItemById,
  getItemsForCategory,
} from '../manifest/manifest';

/**
 * Wardrobe Rules Engine (R1–R10)
 * - R1–R2: body, eyes, mouth are always present.
 * - R3–R4: top and bottom are mandatory in the public MVP room.
 * - R5: underwearBottom & underwearTop always render internally underneath.
 * - R6–R7: hair and shoes are optional (allowNone: true).
 * - R8–R9: tag/conflict schema supports future one-piece outfits clearing top/bottom.
 * - R10: Any invalid incoming appearance normalizes safely to defaults.
 */
export function applyItemSelection(
  current: CharacterAppearance,
  category: SelectableCategory,
  itemId: string | null,
  manifest: CharacterManifest
): CharacterAppearance {
  const rule = manifest.categories[category];
  const next: CharacterAppearance = { ...current, v: PROTOCOL_CHARACTER_VERSION };

  // Removing an optional layer (R6, R7)
  if (itemId === null) {
    if (!rule.allowNone) {
      // R1–R4: Required categories never unequip
      return current;
    }
    if (category === 'hair') next.hair = null;
    if (category === 'shoes') next.shoes = null;
    return normalizeAppearance(next, manifest);
  }

  // Clicking the currently active item toggles it off ONLY if allowNone is true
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

  // R8–R9 conflict clearing (ready for future one-piece outfits)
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
 * valid combination using the manifest defaults.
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

  return {
    v: PROTOCOL_CHARACTER_VERSION,
    eyes: resolveRequired('eyes'),
    mouth: resolveRequired('mouth'),
    top: resolveRequired('top'),
    bottom: resolveRequired('bottom'),
    hair: resolveOptional('hair'),
    shoes: resolveOptional('shoes'),
  };
}

export function appearanceKey(appearance: CharacterAppearance): string {
  return [
    `v${appearance.v}`,
    appearance.hair ?? 'none',
    appearance.eyes,
    appearance.mouth,
    appearance.top,
    appearance.bottom,
    appearance.shoes ?? 'bare',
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

  return normalizeAppearance(
    {
      v: PROTOCOL_CHARACTER_VERSION,
      eyes: pickRequired('eyes'),
      mouth: pickRequired('mouth'),
      top: pickRequired('top'),
      bottom: pickRequired('bottom'),
      hair: pickOptional('hair', 0.12),
      shoes: pickOptional('shoes', 0.2),
    },
    manifest
  );
}
