import { z } from 'zod';
import {
  type CharacterAppearance,
  type CharacterManifest,
  type LayerCategory,
  FULL_SHEET_SPEC,
  PROTOCOL_CHARACTER_VERSION,
} from '../models/types';

export const SelectableCategorySchema = z.enum([
  'hair',
  'eyes',
  'mouth',
  'top',
  'bottom',
  'shoes',
]);

export const LayerCategorySchema = z.enum([
  'body',
  'underwearBottom',
  'underwearTop',
  'bottom',
  'shoes',
  'top',
  'eyes',
  'mouth',
  'hair',
]);

export const CharacterAppearanceSchema = z.object({
  v: z.literal(PROTOCOL_CHARACTER_VERSION),
  eyes: z.string().min(1).max(40),
  mouth: z.string().min(1).max(40),
  hair: z.string().min(1).max(40).nullable(),
  top: z.string().min(1).max(40),
  bottom: z.string().min(1).max(40),
  shoes: z.string().min(1).max(40).nullable(),
  onepiece: z.string().min(1).max(40).nullable().optional(),
});

export const ManifestItemSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(48),
  category: LayerCategorySchema,
  assetKey: z.string().min(1).max(80),
  colorSwatch: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  tags: z.array(z.string()),
  conflictsWith: z.array(z.string()),
  description: z.string().optional(),
});

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  v: PROTOCOL_CHARACTER_VERSION,
  eyes: 'eyes-1',
  mouth: 'mouth-1',
  hair: 'hair-1',
  top: 'top-1',
  bottom: 'bottom-1',
  shoes: 'shoes-1',
};

/**
 * Manifest representing all 17 RGBA layered sprite sheets in CustomCharacterAssets:
 * 1 body + 2 underwear + 2 bottoms + 2 shoes + 2 tops + 3 eyes + 2 mouths + 3 hair = 17.
 */
export const CHIBI_CHARLA_MANIFEST: CharacterManifest = {
  version: 1,
  grid: FULL_SHEET_SPEC,
  categories: {
    body: { required: true, selectable: false, allowNone: false, label: 'Body' },
    underwearBottom: { required: true, selectable: false, allowNone: false, label: 'Base Bottom' },
    underwearTop: { required: true, selectable: false, allowNone: false, label: 'Base Top' },
    hair: { required: false, selectable: true, allowNone: true, label: 'Hair' },
    eyes: { required: true, selectable: true, allowNone: false, label: 'Eyes' },
    mouth: { required: true, selectable: true, allowNone: false, label: 'Mouth' },
    top: { required: true, selectable: true, allowNone: false, label: 'Top' },
    bottom: { required: true, selectable: true, allowNone: false, label: 'Bottom' },
    shoes: { required: false, selectable: true, allowNone: true, label: 'Shoes' },
  },
  defaults: DEFAULT_APPEARANCE,
  items: [
    // Fixed internal base layers (3 real RGBA sprite sheets with procedural fallback)
    {
      id: 'body-base',
      label: 'Chibi Base',
      category: 'body',
      assetKey: 'base-sprite-sheet.png',
      assetUrl: '/assets/base-female/base-sprite-sheet.png',
      colorSwatch: '#F7DFCC',
      tags: ['base'],
      conflictsWith: [],
    },
    {
      id: 'underwear-bottom',
      label: 'Safety Shorts',
      category: 'underwearBottom',
      assetKey: 'underwear-bottom.png',
      assetUrl: '/assets/underwear-bottom/underwear-bottom-1-sprite-sheet.png',
      colorSwatch: '#C9D8DE',
      tags: ['internal'],
      conflictsWith: [],
    },
    {
      id: 'underwear-top',
      label: 'Safety Top',
      category: 'underwearTop',
      assetKey: 'underwear-top.png',
      assetUrl: '/assets/underwear-top/underwear-top-1-sprite-sheet.png',
      colorSwatch: '#C9D8DE',
      tags: ['internal'],
      conflictsWith: [],
    },

    // Hair (3 sheets + optional None)
    {
      id: 'hair-1',
      label: 'Honey Blonde',
      category: 'hair',
      assetKey: 'hair-blonde.png',
      colorSwatch: '#E8B85B',
      tags: ['hair', 'warm'],
      conflictsWith: [],
      description: 'Soft fluffy bangs with sunny golden highlights',
    },
    {
      id: 'hair-2',
      label: 'Silver Bob',
      category: 'hair',
      assetKey: 'hair-silver-bob.png',
      colorSwatch: '#C9CDD9',
      tags: ['hair', 'cool'],
      conflictsWith: [],
      description: 'Rounded pearl bob with tucked side tufts',
    },
    {
      id: 'hair-3',
      label: 'Violet Ponytail',
      category: 'hair',
      assetKey: 'hair-purple-ponytail.png',
      colorSwatch: '#755B85',
      tags: ['hair', 'sway'],
      conflictsWith: [],
      description: 'Plum ponytail that bounces when walking',
    },

    // Eyes (3 sheets — required, includes idle blink)
    {
      id: 'eyes-1',
      label: 'Warm Round',
      category: 'eyes',
      assetKey: 'eyes-warm-round.png',
      colorSwatch: '#4C3028',
      tags: ['eyes', 'blink'],
      conflictsWith: [],
      description: 'Bright storybook eyes with soft blinking',
    },
    {
      id: 'eyes-2',
      label: 'Sleepy Hazel',
      category: 'eyes',
      assetKey: 'eyes-sleepy-hazel.png',
      colorSwatch: '#8C6239',
      tags: ['eyes', 'blink'],
      conflictsWith: [],
      description: 'Relaxed half-lid eyes with cozy lashes',
    },
    {
      id: 'eyes-3',
      label: 'Starlight Violet',
      category: 'eyes',
      assetKey: 'eyes-starlight-violet.png',
      colorSwatch: '#6D5482',
      tags: ['eyes', 'blink'],
      conflictsWith: [],
      description: 'Cheerful wide eyes with double catchlights',
    },

    // Mouth (2 sheets — required)
    {
      id: 'mouth-1',
      label: 'Warm Smile',
      category: 'mouth',
      assetKey: 'mouth-smile.png',
      colorSwatch: '#E07A74',
      tags: ['mouth'],
      conflictsWith: [],
      description: 'Gentle happy smile across every animation',
    },
    {
      id: 'mouth-2',
      label: 'Kitty Grin',
      category: 'mouth',
      assetKey: 'mouth-kitty.png',
      colorSwatch: '#D46A7E',
      tags: ['mouth'],
      conflictsWith: [],
      description: 'Playful storybook smile with cheer open mouth',
    },

    // Tops (2 sheets — required)
    {
      id: 'top-1',
      label: 'Lavender Shirt',
      category: 'top',
      assetKey: 'top-lavender-shirt.png',
      colorSwatch: '#C1C4E8',
      tags: ['top', 'casual'],
      conflictsWith: ['onepiece'],
      description: 'Collared button shirt in dusty lavender',
    },
    {
      id: 'top-2',
      label: 'Mustard Hoodie',
      category: 'top',
      assetKey: 'top-mustard-hoodie.png',
      colorSwatch: '#E3A642',
      tags: ['top', 'cozy'],
      conflictsWith: ['onepiece'],
      description: 'Cozy pullover hoodie with drawstrings',
    },

    // Bottoms (2 sheets — required)
    {
      id: 'bottom-1',
      label: 'Pleated Skirt',
      category: 'bottom',
      assetKey: 'bottom-pleated-skirt.png',
      colorSwatch: '#303551',
      tags: ['bottom', 'skirt'],
      conflictsWith: ['onepiece'],
      description: 'Crisp navy pleated skirt with stitched hem',
    },
    {
      id: 'bottom-2',
      label: 'Cargo Pants',
      category: 'bottom',
      assetKey: 'bottom-cargo-pants.png',
      colorSwatch: '#78815A',
      tags: ['bottom', 'pants'],
      conflictsWith: ['onepiece'],
      description: 'Olive utility pants with side pockets',
    },

    // Shoes (2 sheets + optional Barefoot)
    {
      id: 'shoes-1',
      label: 'Canvas Sneakers',
      category: 'shoes',
      assetKey: 'shoes-sneakers.png',
      colorSwatch: '#D99E3D',
      tags: ['shoes'],
      conflictsWith: [],
      description: 'Cream low-tops with mustard stripe',
    },
    {
      id: 'shoes-2',
      label: 'Chestnut Boots',
      category: 'shoes',
      assetKey: 'shoes-boots.png',
      colorSwatch: '#784D46',
      tags: ['shoes'],
      conflictsWith: [],
      description: 'Warm leather ankle boots with soles',
    },
  ],
};

export function getItemsForCategory(
  manifest: CharacterManifest,
  category: LayerCategory
): typeof manifest.items {
  return manifest.items.filter((item) => item.category === category);
}

export function getItemById(manifest: CharacterManifest, id: string | null | undefined) {
  if (!id) return undefined;
  return manifest.items.find((item) => item.id === id);
}

export function countVisibleCombinations(manifest: CharacterManifest): number {
  const categories = ['hair', 'eyes', 'mouth', 'top', 'bottom', 'shoes'] as const;
  return categories.reduce((acc, cat) => {
    const items = getItemsForCategory(manifest, cat).length;
    const options = manifest.categories[cat].allowNone ? items + 1 : items;
    return acc * Math.max(1, options);
  }, 1);
}

export function validateManifest(manifest: CharacterManifest): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const item of manifest.items) {
    const parsed = ManifestItemSchema.safeParse(item);
    if (!parsed.success) {
      errors.push(`Invalid item ${item.id}: ${parsed.error.message}`);
    }
    if (ids.has(item.id)) {
      errors.push(`Duplicate item ID: ${item.id}`);
    }
    ids.add(item.id);
  }
  if (manifest.grid.width % manifest.grid.cols !== 0) {
    errors.push('Sheet width is not evenly divisible by cols');
  }
  if (manifest.grid.height % manifest.grid.rows !== 0) {
    errors.push('Sheet height is not evenly divisible by rows');
  }
  return { valid: errors.length === 0, errors };
}
