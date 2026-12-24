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
  'head',
  'eyes',
  'mouth',
  'onepiece',
  'top',
  'hands',
  'bottom',
  'underwearBottom',
  'shoes',
]);

export const LayerCategorySchema = z.enum([
  'body',
  'underwearBottom',
  'underwearTop',
  'bottom',
  'shoes',
  'onepiece',
  'top',
  'hands',
  'eyes',
  'mouth',
  'hair',
  'head',
]);

export const CharacterColorsSchema = z
  .object({
    skin: z.string().min(1).max(32).optional(),
    hair: z.string().min(1).max(32).optional(),
    head: z.string().min(1).max(32).optional(),
    eyes: z.string().min(1).max(32).optional(),
    onepiece: z.string().min(1).max(32).optional(),
    top: z.string().min(1).max(32).optional(),
    hands: z.string().min(1).max(32).optional(),
    bottom: z.string().min(1).max(32).optional(),
    underwearBottom: z.string().min(1).max(32).optional(),
    shoes: z.string().min(1).max(32).optional(),
  })
  .optional();

export const CharacterAppearanceSchema = z.object({
  v: z.literal(PROTOCOL_CHARACTER_VERSION),
  eyes: z.string().min(1).max(40),
  mouth: z.string().min(1).max(40),
  hair: z.string().min(1).max(40).nullable(),
  head: z.string().min(1).max(40).nullable().optional(),
  top: z.string().min(1).max(40),
  hands: z.string().min(1).max(40).nullable().optional(),
  bottom: z.string().min(1).max(40),
  underwearBottom: z.string().min(1).max(40).optional(),
  shoes: z.string().min(1).max(40).nullable(),
  onepiece: z.string().min(1).max(40).nullable().optional(),
  colors: CharacterColorsSchema,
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
  head: null,
  top: 'top-1',
  hands: null,
  bottom: 'bottom-1',
  underwearBottom: 'underwear-bottom',
  shoes: 'shoes-1',
  onepiece: null,
};

/**
 * Manifest representing all 31 RGBA layered sprite sheets in /public/assets:
 * 1 body + 3 underwear + 4 bottoms + 3 shoes + 1 one-piece + 4 tops + 2 hands + 3 eyes + 2 mouths + 5 hair + 3 head = 31.
 */
export const CHIBI_CHARLA_MANIFEST: CharacterManifest = {
  version: 1,
  grid: FULL_SHEET_SPEC,
  categories: {
    body: { required: true, selectable: false, allowNone: false, label: 'Body' },
    underwearBottom: { required: true, selectable: true, allowNone: false, label: 'Tights' },
    underwearTop: { required: true, selectable: false, allowNone: false, label: 'Base Top' },
    hair: { required: false, selectable: true, allowNone: true, label: 'Hair' },
    head: { required: false, selectable: true, allowNone: true, label: 'Head' },
    eyes: { required: true, selectable: true, allowNone: false, label: 'Eyes' },
    mouth: { required: true, selectable: true, allowNone: false, label: 'Mouth' },
    onepiece: { required: false, selectable: true, allowNone: true, label: 'Dress' },
    top: { required: true, selectable: true, allowNone: false, label: 'Top' },
    hands: { required: false, selectable: true, allowNone: true, label: 'Hands' },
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
      tags: ['internal', 'shorts'],
      conflictsWith: [],
      description: 'Soft safety shorts worn underneath skirts and dresses',
    },
    {
      id: 'underwear-bottom-2',
      label: 'Sheer Tights',
      category: 'underwearBottom',
      assetKey: 'underwear-bottom-tights.png',
      assetUrl: '/assets/underwear-bottom/underwear-bottom-2-sprite-sheet.png',
      colorSwatch: '#5C4340',
      tags: ['internal', 'tights', 'cafe'],
      conflictsWith: [],
      description: 'Dark sheer tights worn under skirts and dresses',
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

    // Hair (5 real RGBA sprite sheets + optional None; procedural fallback)
    {
      id: 'hair-1',
      label: 'Honey Blonde',
      category: 'hair',
      assetKey: 'hair-blonde.png',
      assetUrl: '/assets/female-hairstyles/hair-1-sprite-sheet.png',
      colorSwatch: '#E8B85B',
      tags: ['hair', 'warm'],
      conflictsWith: [],
      description: 'Long wavy golden hair with soft bangs',
    },
    {
      id: 'hair-2',
      label: 'Silver Bob',
      category: 'hair',
      assetKey: 'hair-silver-bob.png',
      assetUrl: '/assets/female-hairstyles/hair-2-sprite-sheet.png',
      colorSwatch: '#C9CDD9',
      tags: ['hair', 'cool'],
      conflictsWith: [],
      description: 'Rounded pearl bob with soft side tufts',
    },
    {
      id: 'hair-3',
      label: 'Violet Ponytail',
      category: 'hair',
      assetKey: 'hair-purple-ponytail.png',
      assetUrl: '/assets/female-hairstyles/hair-3-sprite-sheet.png',
      colorSwatch: '#755B85',
      tags: ['hair', 'sway'],
      conflictsWith: [],
      description: 'High plum ponytail that sways with movement',
    },
    {
      id: 'hair-5',
      label: 'Long Waves',
      category: 'hair',
      assetKey: 'hair-long-waves.png',
      assetUrl: '/assets/female-hairstyles/hair-5-sprite-sheet.png',
      colorSwatch: '#F0BC66',
      tags: ['hair', 'warm', 'long'],
      conflictsWith: [],
      description: 'Sweeping layered waves with soft parted bangs',
    },
    {
      id: 'hair-6',
      label: 'Espresso Bob',
      category: 'hair',
      assetKey: 'hair-espresso-bob.png',
      assetUrl: '/assets/female-hairstyles/hair-6-sprite-sheet.png',
      colorSwatch: '#544342',
      tags: ['hair', 'short', 'cafe'],
      conflictsWith: [],
      description: 'Short layered espresso bob with soft side tufts',
    },

    // Eyes (3 real RGBA sprite sheets — required, includes blinks & winks; procedural fallback)
    {
      id: 'eyes-1',
      label: 'Warm Amber',
      category: 'eyes',
      assetKey: 'eyes-warm-round.png',
      assetUrl: '/assets/female-eyes/eyes-1-sprite-sheet.png',
      colorSwatch: '#7A5434',
      tags: ['eyes', 'blink'],
      conflictsWith: [],
      description: 'Warm amber eyes with soft blinks and winks',
    },
    {
      id: 'eyes-2',
      label: 'Rose Brown',
      category: 'eyes',
      assetKey: 'eyes-sleepy-hazel.png',
      assetUrl: '/assets/female-eyes/eyes-2-sprite-sheet.png',
      colorSwatch: '#8C6239',
      tags: ['eyes', 'blink'],
      conflictsWith: [],
      description: 'Warm brown eyes with gentle rosy glow',
    },
    {
      id: 'eyes-3',
      label: 'Starlight Violet',
      category: 'eyes',
      assetKey: 'eyes-starlight-violet.png',
      assetUrl: '/assets/female-eyes/eyes-3-sprite-sheet.png',
      colorSwatch: '#6D5482',
      tags: ['eyes', 'blink'],
      conflictsWith: [],
      description: 'Bright violet-blue eyes with sparkling highlights',
    },

    // Mouth (2 real RGBA sprite sheets — required; procedural fallback)
    {
      id: 'mouth-1',
      label: 'Warm Smile',
      category: 'mouth',
      assetKey: 'mouth-smile.png',
      assetUrl: '/assets/mouths/mouth-1-sprite-sheet.png',
      colorSwatch: '#E07A74',
      tags: ['mouth'],
      conflictsWith: [],
      description: 'Sweet gentle smile with happy open laugh',
    },
    {
      id: 'mouth-2',
      label: 'Sharp Grin',
      category: 'mouth',
      assetKey: 'mouth-kitty.png',
      assetUrl: '/assets/mouths/mouth-2-sprite-sheet.png',
      frameTransform: { scale: 0.44, offsetY: 8 },
      colorSwatch: '#D46A7E',
      tags: ['mouth'],
      conflictsWith: [],
      description: 'Playful toothy grin fitted to chibi face',
    },

    // Tops (2 real RGBA sprite sheets — required; procedural fallback)
    {
      id: 'top-1',
      label: 'Lavender Blouse',
      category: 'top',
      assetKey: 'top-lavender-shirt.png',
      assetUrl: '/assets/tops/top-1-sprite-sheet.png',
      colorSwatch: '#C1C4E8',
      tags: ['top', 'casual'],
      conflictsWith: ['onepiece'],
      description: 'Puff-sleeve lavender blouse with ribbon bow',
    },
    {
      id: 'top-2',
      label: 'Mustard Hoodie',
      category: 'top',
      assetKey: 'top-mustard-hoodie.png',
      assetUrl: '/assets/tops/top-2-sprite-sheet.png',
      colorSwatch: '#E3A642',
      tags: ['top', 'cozy'],
      conflictsWith: ['onepiece'],
      description: 'Cozy pullover hoodie with drawstrings',
    },
    {
      id: 'top-3',
      label: 'Café Maid Top',
      category: 'top',
      assetKey: 'top-maid-vest.png',
      assetUrl: '/assets/tops/top-3-sprite-sheet.png',
      colorSwatch: '#303551',
      tags: ['top', 'maid', 'cafe'],
      conflictsWith: ['onepiece'],
      description: 'Ruffled maid blouse with dark corset vest and cuffs',
    },
    {
      id: 'top-4',
      label: 'Ribbon Shirt',
      category: 'top',
      assetKey: 'top-ribbon-shirt.png',
      assetUrl: '/assets/tops/top-4-sprite-sheet.png',
      colorSwatch: '#F7F5FA',
      tags: ['top', 'shirt', 'ribbon', 'cafe'],
      conflictsWith: ['onepiece'],
      description: 'Crisp long-sleeve button shirt with burgundy bow',
    },

    // One-Piece Dresses (occupies both top and bottom when equipped)
    {
      id: 'dress-1',
      label: 'Halter Sundress',
      category: 'onepiece',
      assetKey: 'dress-halter-sundress.png',
      assetUrl: '/assets/one-piece/dress-1-sprite-sheet.png',
      colorSwatch: '#FBF3E7',
      tags: ['onepiece', 'dress', 'summer', 'cafe'],
      conflictsWith: ['top', 'bottom'],
      description: 'Fitted halter dress replacing top & bottom',
    },

    // Hands (2 real RGBA sprite sheets + optional None)
    {
      id: 'hands-1',
      label: 'Ruffled Cuffs',
      category: 'hands',
      assetKey: 'hands-maid-cuffs.png',
      assetUrl: '/assets/hands/hands-1-sprite-sheet.png',
      colorSwatch: '#E8E9F0',
      tags: ['hands', 'maid', 'cafe'],
      conflictsWith: [],
      description: 'White ruffled wrist cuffs for any outfit',
    },
    {
      id: 'hands-2',
      label: 'Long Gloves',
      category: 'hands',
      assetKey: 'hands-long-gloves.png',
      assetUrl: '/assets/hands/hands-2-sprite-sheet.png',
      colorSwatch: '#F4F5F9',
      tags: ['hands', 'gloves', 'summer', 'cafe'],
      conflictsWith: [],
      description: 'Sleek elbow-length tea gloves',
    },

    // Head (3 real RGBA sprite sheets + optional None)
    {
      id: 'head-1',
      label: 'Maid Headband',
      category: 'head',
      assetKey: 'head-maid-band.png',
      assetUrl: '/assets/head/head-1-sprite-sheet.png',
      colorSwatch: '#FBF3E7',
      tags: ['head', 'maid', 'cafe'],
      conflictsWith: [],
      description: 'Frilled café headband that sits atop hair',
    },
    {
      id: 'head-2',
      label: 'Summer Sun Hat',
      category: 'head',
      assetKey: 'head-sun-hat.png',
      assetUrl: '/assets/head/head-2-sprite-sheet.png',
      colorSwatch: '#D45757',
      tags: ['head', 'hat', 'summer', 'cafe'],
      conflictsWith: [],
      description: 'Wide-brimmed white hat with coral ribbon',
    },
    {
      id: 'head-3',
      label: 'Slim Glasses',
      category: 'head',
      assetKey: 'head-slim-glasses.png',
      assetUrl: '/assets/head/head-3-sprite-sheet.png',
      colorSwatch: '#4A3A40',
      tags: ['head', 'glasses', 'cafe'],
      conflictsWith: [],
      description: 'Classic rectangular glasses with clear lenses',
    },

    // Bottoms (3 real RGBA sprite sheets — required; procedural fallback)
    {
      id: 'bottom-1',
      label: 'Pleated Skirt',
      category: 'bottom',
      assetKey: 'bottom-pleated-skirt.png',
      assetUrl: '/assets/bottom/bottom-1-sprite-sheet.png',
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
      assetUrl: '/assets/bottom/bottom-2-sprite-sheet.png',
      colorSwatch: '#78815A',
      tags: ['bottom', 'pants'],
      conflictsWith: ['onepiece'],
      description: 'Olive utility pants with cuffed hems and pockets',
    },
    {
      id: 'bottom-3',
      label: 'Café Maid Skirt',
      category: 'bottom',
      assetKey: 'bottom-maid-apron.png',
      assetUrl: '/assets/bottom/bottom-3-sprite-sheet.png',
      colorSwatch: '#272C40',
      tags: ['bottom', 'skirt', 'maid', 'cafe'],
      conflictsWith: ['onepiece'],
      description: 'Ruffled skirt with crisp white apron and bow',
    },
    {
      id: 'bottom-4',
      label: 'Tailored Mini',
      category: 'bottom',
      assetKey: 'bottom-tailored-mini.png',
      assetUrl: '/assets/bottom/bottom-4-sprite-sheet.png',
      colorSwatch: '#444652',
      tags: ['bottom', 'skirt', 'mini', 'cafe'],
      conflictsWith: ['onepiece'],
      description: 'Fitted slate-charcoal mini skirt with crisp seam',
    },

    // Shoes (3 real RGBA sprite sheets + optional Barefoot; procedural fallback)
    {
      id: 'shoes-1',
      label: 'Navy Sneakers',
      category: 'shoes',
      assetKey: 'shoes-sneakers.png',
      assetUrl: '/assets/shoes/shoes-1-sprite-sheet.png',
      colorSwatch: '#3A4366',
      tags: ['shoes'],
      conflictsWith: [],
      description: 'Classic navy canvas sneakers with white soles',
    },
    {
      id: 'shoes-2',
      label: 'Chestnut Boots',
      category: 'shoes',
      assetKey: 'shoes-boots.png',
      assetUrl: '/assets/shoes/shoes-2-sprite-sheet.png',
      colorSwatch: '#784D46',
      tags: ['shoes'],
      conflictsWith: [],
      description: 'Warm lace-up leather ankle boots',
    },
    {
      id: 'shoes-6',
      label: 'Café Heels',
      category: 'shoes',
      assetKey: 'shoes-heels.png',
      assetUrl: '/assets/shoes/shoes-6-sprite-sheet.png',
      colorSwatch: '#2B2B30',
      tags: ['shoes', 'heels', 'cafe'],
      conflictsWith: [],
      description: 'Sleek heeled pumps with low silhouette',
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
  const countOpts = (cat: 'hair' | 'head' | 'eyes' | 'mouth' | 'hands' | 'underwearBottom' | 'shoes') => {
    const items = getItemsForCategory(manifest, cat).length;
    return Math.max(1, manifest.categories[cat].allowNone ? items + 1 : items);
  };
  const tops = Math.max(1, getItemsForCategory(manifest, 'top').length);
  const bottoms = Math.max(1, getItemsForCategory(manifest, 'bottom').length);
  const dresses = getItemsForCategory(manifest, 'onepiece').length;
  const outfitBodies = tops * bottoms + dresses;

  return (
    countOpts('hair') *
    countOpts('head') *
    countOpts('eyes') *
    countOpts('mouth') *
    outfitBodies *
    countOpts('hands') *
    countOpts('underwearBottom') *
    countOpts('shoes')
  );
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
