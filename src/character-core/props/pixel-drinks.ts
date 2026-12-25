import { type AnimationState } from '../models/types';

export type CafeDrinkId =
  | 'matcha'
  | 'boba'
  | 'strawberry'
  | 'espresso'
  | 'cream-soda'
  | 'taro';

export interface CafeDrinkDef {
  id: CafeDrinkId;
  label: string;
  swatch: string;
  rows: readonly string[];
  palette: Readonly<Record<string, string>>;
}

const DRINK_GRID_W = 16;
const DRINK_GRID_H = 22;

/**
 * Hand-crafted 16×22 crisp pixel-art café drinks using espresso ink (#3A2520)
 * so they match ChibiCharla's hand-inked storybook aesthetic.
 */
export const CAFE_DRINKS: readonly CafeDrinkDef[] = [
  {
    id: 'matcha',
    label: 'Matcha Latte',
    swatch: '#789A5A',
    palette: {
      '.': '',
      O: '#3A2520',
      S: '#B68A57', // bamboo straw
      L: '#E4F0EE', // lid / glass shine
      W: '#FFF9F0', // cold milk layer
      G: '#89AF64', // matcha light
      D: '#5D8043', // matcha shade
      I: '#CBE6E2', // ice cube
      H: '#FFFFFF', // specular highlight
    },
    rows: [
      '..........OO....',
      '.........OSSOO..',
      '........OSSO....',
      '.......OSSO.....',
      '....OOOOOOOOO...',
      '...OLHLLLLLLLO..',
      '..OLHLLLLLLLLLO.',
      '..OOOOOOOOOOOOO.',
      '...OGGIGGHGGDO..',
      '...OGGGGHGGGDO..',
      '...OGIIGGGIGDO..',
      '...OGGGDGGGGDO..',
      '...OODGGGDGGDO..',
      '...OWWGGGGWWWO..',
      '...OWWWGGWWWWO..',
      '....OWWWWWWWO...',
      '....OWHWWWWWO...',
      '....OWWWWWLWO...',
      '....OOWWWLLOO...',
      '.....OOOOOOO....',
      '................',
      '................',
    ],
  },
  {
    id: 'boba',
    label: 'Brown Sugar Boba',
    swatch: '#B97A4B',
    palette: {
      '.': '',
      O: '#3A2520',
      P: '#755B85', // wide plum straw
      L: '#F0E6DC', // dome lid
      H: '#FFFFFF', // shine
      M: '#DFB384', // milk tea
      C: '#9B5F32', // brown sugar swirl
      B: '#2E1E1B', // tapioca pearls
    },
    rows: [
      '..........OO....',
      '.........OPPO...',
      '........OPPO....',
      '.......OPPO.....',
      '....OOOOOOOOO...',
      '...OLHLLLLLLLO..',
      '..OLHLLLHLLLLLO.',
      '..OOOOOOOOOOOOO.',
      '...OHMMMMMMCMO..',
      '...OMMMCMMMMMO..',
      '...OMMCMMMMCMO..',
      '...OCMMMMMCMMO..',
      '...OMMMCMMMMMO..',
      '...OMHMMMMCCMO..',
      '...OBBMBBMBBMO..',
      '....OBMBBMBBO...',
      '....OBBMBBBMO...',
      '....OMBBMBBBO...',
      '....OOBBBBBBO...',
      '.....OOOOOOO....',
      '................',
      '................',
    ],
  },
  {
    id: 'strawberry',
    label: 'Strawberry Milk',
    swatch: '#F090A0',
    palette: {
      '.': '',
      O: '#3A2520',
      S: '#E86C82', // striped straw
      W: '#FFF9F2', // whipped cream
      R: '#D94B5F', // berry
      G: '#6D9E52', // berry leaf
      P: '#F5A6B4', // pink milk
      D: '#DC7F91', // shade
      H: '#FFFFFF',
    },
    rows: [
      '...........OO...',
      '..........OSSO..',
      '.........OWWO...',
      '........OSSO....',
      '......OGGRGGO...',
      '.....OOWRRRWOO..',
      '....OWWWHWWWWWO.',
      '...OWWWWWWWWWWO.',
      '..OOOOOOOOOOOOO.',
      '...OHPPPPPPPDO..',
      '...OPPPPPPPPDO..',
      '...OPDHPDPPPDO..',
      '...OPPPPPPPPDO..',
      '...OPPHPPPPPDO..',
      '...OWPPPPPPWWO..',
      '....OWWPPWWWO...',
      '....OPWWWWPPO...',
      '....OPPPPPPDO...',
      '....OODDDDDDO...',
      '.....OOOOOOO....',
      '................',
      '................',
    ],
  },
  {
    id: 'espresso',
    label: 'Warm Latte Art',
    swatch: '#C4825A',
    palette: {
      '.': '',
      O: '#3A2520',
      V: '#D6CFC7', // steam
      M: '#FBF3E7', // cream ceramic mug
      S: '#E3D0B8', // mug shade
      C: '#8C5633', // coffee crema
      H: '#FFFFFF', // foam heart
      T: '#E3A642', // mustard stripe band
    },
    rows: [
      '.....O...O......',
      '....OV...OV.....',
      '.....VO...VO....',
      '....OV...OV.....',
      '................',
      '................',
      '...OOOOOOOOOO...',
      '..OMCCCCCCCCMO..',
      '..OMCHHCCCHCMO..',
      '..OMCCCHHCCCCO..',
      '..OOOOOOOOOOOO..',
      '..OMMMMMMMMSOOOO',
      '..OMHMMMMMMSOMMO',
      '..OTTTTTTTTSO.MO',
      '..OTTTTTTTTSO.MO',
      '..OMMMMMMMMSOMMO',
      '..OMMMMMMMMSOOOO',
      '...OMMMMMMMSO...',
      '...OSSSSSSSSO...',
      '....OOOOOOOO....',
      '................',
      '................',
    ],
  },
  {
    id: 'cream-soda',
    label: 'Sky Cream Soda',
    swatch: '#62A8D1',
    palette: {
      '.': '',
      O: '#3A2520',
      S: '#E07070', // cherry / straw
      L: '#FBF3E7', // ice cream scoop
      B: '#7CC3E8', // fizzy sky blue
      D: '#4E92BD', // soda shade
      H: '#FFFFFF', // bubbles & shine
      G: '#81B064', // stem
    },
    rows: [
      '..........OGOO..',
      '.........OSSOO..',
      '........OSRSO...',
      '......OOOSROO...',
      '.....OLLHLLLO...',
      '....OLLLHLLLLOO.',
      '...OLHLLLLLLLLO.',
      '..OOOOOOOOOOOOO.',
      '...OBHBBHBBBDO..',
      '...OBBBBBBHBDO..',
      '...OBBHHBBBBDO..',
      '...OBBBBBBBBDO..',
      '...OHBBBBBHBDO..',
      '...OBBBBBBBBDO..',
      '...OBBHBBBBBDO..',
      '....ODBBBBDBO...',
      '....ODBBBBBDO...',
      '....OODDDDDOO...',
      '.....OOOOOOO....',
      '......OOBOO.....',
      '....OOOOOOOOO...',
      '................',
    ],
  },
  {
    id: 'taro',
    label: 'Taro Boba Tea',
    swatch: '#A78CC7',
    palette: {
      '.': '',
      O: '#3A2520',
      S: '#C1C4E8', // lavender straw
      W: '#FFF9F2', // cream foam
      T: '#BEA5DB', // taro light
      D: '#9375B8', // taro shade
      B: '#2E1E1B', // pearls
      H: '#FFFFFF',
    },
    rows: [
      '..........OO....',
      '.........OSSO...',
      '........OSSO....',
      '.......OSSO.....',
      '....OOOOOOOOO...',
      '...OWHWWWWWWWO..',
      '..OWWWHWWWWWWWO.',
      '..OOOOOOOOOOOOO.',
      '...OHTTTTTTTDO..',
      '...OTTTTTTTTDO..',
      '...OTTHHTTTTDO..',
      '...OTTTTTTTTDO..',
      '...OTTTTTTTTDO..',
      '...OTHTTTTDDDO..',
      '...OBBTBBTBBDO..',
      '....OBTBBTBBO...',
      '....OBBTBBBDO...',
      '....ODBBTBBBO...',
      '....OOBBBBBBO...',
      '.....OOOOOOO....',
      '................',
      '................',
    ],
  },
];

const drinkCanvasCache = new Map<CafeDrinkId, HTMLCanvasElement>();

export function getCafeDrinkById(id: string | null | undefined): CafeDrinkDef | null {
  if (!id) return null;
  return CAFE_DRINKS.find((d) => d.id === id) ?? null;
}

export function isValidCafeDrinkId(id: string | null | undefined): id is CafeDrinkId {
  return Boolean(id && CAFE_DRINKS.some((d) => d.id === id));
}

export function pickRandomCafeDrink(excludeId?: CafeDrinkId | null): CafeDrinkDef {
  const pool =
    excludeId && CAFE_DRINKS.length > 1
      ? CAFE_DRINKS.filter((d) => d.id !== excludeId)
      : CAFE_DRINKS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function getPixelDrinkCanvas(id: CafeDrinkId): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = drinkCanvasCache.get(id);
  if (cached) return cached;

  const def = getCafeDrinkById(id);
  if (!def) return null;

  const canvas = document.createElement('canvas');
  canvas.width = DRINK_GRID_W;
  canvas.height = DRINK_GRID_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  def.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = def.palette[ch] ?? (ch === 'R' ? '#D94B5F' : ch === 'P' ? '#F5A6B4' : '');
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  });

  drinkCanvasCache.set(id, canvas);
  return canvas;
}

/**
 * Draw a crisp pixel café drink held naturally beside a chibi character's hand.
 * Respects horizontal facing direction, walk bobbing, celebrate hop, and sit height.
 */
export function drawHeldPixelDrink(
  ctx: CanvasRenderingContext2D,
  drinkId: CafeDrinkId | null | undefined,
  anim: AnimationState,
  frameCol: number,
  footX: number,
  footY: number,
  charHeightPx: number,
  facing: 'left' | 'right'
): void {
  if (!drinkId) return;
  const sprite = getPixelDrinkCanvas(drinkId);
  if (!sprite) return;

  // Crisp pixel art scaling proportional to character size
  const drinkH = Math.max(20, Math.round(charHeightPx * 0.2));
  const drinkW = Math.round(drinkH * (DRINK_GRID_W / DRINK_GRID_H));

  const dir = facing === 'left' ? -1 : 1;
  let offsetX = charHeightPx * 0.14 * dir;
  let offsetY = -charHeightPx * 0.34;
  let tiltRad = 0.06 * dir;

  if (anim === 'idle') {
    offsetY += Math.sin((frameCol / 6) * Math.PI * 2) * (charHeightPx * 0.012);
  } else if (anim === 'walk') {
    offsetX += (frameCol % 2 === 0 ? 1 : -1) * charHeightPx * 0.016 * dir;
    offsetY += Math.abs(Math.sin((frameCol / 6) * Math.PI * 2)) * (charHeightPx * 0.022);
    tiltRad = (frameCol % 2 === 0 ? 0.12 : -0.04) * dir;
  } else if (anim === 'celebrate') {
    offsetY += frameCol === 2 ? -charHeightPx * 0.12 : charHeightPx * 0.01;
    tiltRad = (frameCol === 2 ? 0.18 : -0.06) * dir;
  } else if (anim === 'sit') {
    offsetX = charHeightPx * 0.13 * dir;
    offsetY = -charHeightPx * 0.26;
    tiltRad = 0.04 * dir;
  } else if (anim === 'wave') {
    // Hold drink snugly in the opposite resting hand during a wave
    offsetX = -charHeightPx * 0.13 * dir;
    offsetY = -charHeightPx * 0.32;
    tiltRad = -0.05 * dir;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(footX + offsetX, footY + offsetY);
  ctx.rotate(tiltRad);
  if (facing === 'left') {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(sprite, -drinkW / 2, -drinkH / 2, drinkW, drinkH);
  ctx.restore();
}
