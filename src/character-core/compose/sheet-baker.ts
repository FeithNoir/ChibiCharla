import {
  type BakedCharacterSheet,
  type CharacterAppearance,
  type CharacterManifest,
  type LayerCategory,
  type ManifestItem,
  type SpriteGridSpec,
  FULL_SHEET_SPEC,
  HALF_SHEET_SPEC,
  ORDERED_LAYERS,
} from '../models/types';
import { getItemById, getItemsForCategory } from '../manifest/manifest';
import { appearanceKey, normalizeAppearance } from '../rules/wardrobe-rules';
import { getFrameRect } from '../animation/animation-clock';
import { ProceduralSheetProvider } from '../assets/procedural-sheets';
import { SheetImageLoader } from '../assets/sheet-image-loader';
import { type ColorSlot, getColorSwatch } from '../palette/color-palettes';
import { applySelectiveRecolor } from './color-recolor';

function resolveLayerItem(
  category: LayerCategory,
  appearance: CharacterAppearance,
  manifest: CharacterManifest
): ManifestItem | null {
  const activeOnePiece = appearance.onepiece
    ? getItemById(manifest, appearance.onepiece) ?? null
    : null;

  switch (category) {
    case 'body':
      return getItemsForCategory(manifest, 'body')[0] ?? null;
    case 'underwearBottom':
      return (
        getItemById(manifest, appearance.underwearBottom) ??
        getItemsForCategory(manifest, 'underwearBottom')[0] ??
        null
      );
    case 'underwearTop':
      return getItemsForCategory(manifest, 'underwearTop')[0] ?? null;
    case 'bottom':
      if (activeOnePiece) return null;
      return getItemById(manifest, appearance.bottom) ?? null;
    case 'shoes':
      return getItemById(manifest, appearance.shoes) ?? null;
    case 'onepiece':
      return activeOnePiece;
    case 'top':
      if (activeOnePiece) return null;
      return getItemById(manifest, appearance.top) ?? null;
    case 'hands':
      return getItemById(manifest, appearance.hands) ?? null;
    case 'eyes':
      return getItemById(manifest, appearance.eyes) ?? null;
    case 'mouth':
      return getItemById(manifest, appearance.mouth) ?? null;
    case 'hair':
      return getItemById(manifest, appearance.hair) ?? null;
    case 'head':
      return getItemById(manifest, appearance.head) ?? null;
  }
}

function categoryToColorSlot(category: LayerCategory): ColorSlot | null {
  switch (category) {
    case 'body':
      return 'skin';
    case 'hair':
      return 'hair';
    case 'head':
      return 'head';
    case 'eyes':
      return 'eyes';
    case 'onepiece':
      return 'onepiece';
    case 'top':
      return 'top';
    case 'hands':
      return 'hands';
    case 'bottom':
      return 'bottom';
    case 'underwearBottom':
      return 'underwearBottom';
    case 'shoes':
      return 'shoes';
    default:
      return null;
  }
}

/**
 * LRU Bake Cache keeping memory flat across large rooms
 * (default 30 desktop / 12 mobile baked character sheets).
 * Loads real PNG/WebP sprite sheets from manifest assetUrl paths first,
 * applies optional selective HSL recoloring (preserving outlines, sclera, and white trims),
 * and seamlessly falls back to procedural sheets if any image fails to load.
 */
export class CharacterSheetBaker {
  private readonly cache = new Map<string, BakedCharacterSheet>();
  private readonly recolorCache = new Map<string, HTMLCanvasElement>();
  private readonly thumbDataCache = new Map<string, string>();
  private readonly maxEntries: number;
  private readonly maxRecolorEntries: number;
  private readonly maxThumbEntries = 120;
  private readonly provider: ProceduralSheetProvider;
  private readonly imageLoader: SheetImageLoader;
  private readonly assetListeners = new Set<() => void>();
  private bakeCount = 0;

  constructor(
    private readonly manifest: CharacterManifest,
    options?: {
      maxCacheEntries?: number;
      spec?: SpriteGridSpec;
      provider?: ProceduralSheetProvider;
      imageLoader?: SheetImageLoader;
    }
  ) {
    this.maxEntries = options?.maxCacheEntries ?? 30;
    this.maxRecolorEntries = this.maxEntries <= 16 ? 20 : 48;
    this.provider =
      options?.provider ?? new ProceduralSheetProvider(options?.spec ?? HALF_SHEET_SPEC);
    this.imageLoader = options?.imageLoader ?? new SheetImageLoader();

    this.imageLoader.subscribe(() => {
      this.cache.clear();
      this.recolorCache.clear();
      this.thumbDataCache.clear();
      for (const listener of this.assetListeners) {
        listener();
      }
    });

    this.preloadRealAssets();
  }

  preloadRealAssets(): void {
    this.requestAppearanceAssets(this.manifest.defaults);
    if (typeof window === 'undefined') return;

    const loadRest = () => {
      for (const item of this.manifest.items) {
        if (item.assetUrl) {
          this.imageLoader.request(item.assetUrl);
        }
      }
    };

    const idle = window.requestIdleCallback?.bind(window);
    if (idle) {
      idle(() => loadRest(), { timeout: 1800 });
    } else {
      window.setTimeout(loadRest, 350);
    }
  }

  requestAppearanceAssets(appearance: CharacterAppearance): void {
    const selectedIds = new Set(
      [
        appearance.eyes,
        appearance.mouth,
        appearance.hair,
        appearance.head,
        appearance.top,
        appearance.hands,
        appearance.bottom,
        appearance.underwearBottom,
        appearance.shoes,
        appearance.onepiece,
      ].filter((id): id is string => Boolean(id))
    );

    for (const item of this.manifest.items) {
      if (!item.assetUrl) continue;
      if (
        item.category === 'body' ||
        item.category === 'underwearTop' ||
        selectedIds.has(item.id)
      ) {
        this.imageLoader.request(item.assetUrl);
      }
    }
  }

  onAssetsUpdated(listener: () => void): () => void {
    this.assetListeners.add(listener);
    return () => this.assetListeners.delete(listener);
  }

  getAssetsVersion(): number {
    return this.imageLoader.getVersion();
  }

  isRealBaseLoaded(): boolean {
    const bodyItem = getItemsForCategory(this.manifest, 'body')[0];
    return Boolean(bodyItem?.assetUrl && this.imageLoader.isLoaded(bodyItem.assetUrl));
  }

  getRealBaseCanvas(spec?: SpriteGridSpec): HTMLCanvasElement | null {
    const bodyItem = getItemsForCategory(this.manifest, 'body')[0];
    if (!bodyItem?.assetUrl) return null;
    return this.imageLoader.getCanvas(bodyItem.assetUrl, spec ?? this.provider.getSpec());
  }

  getProvider(): ProceduralSheetProvider {
    return this.provider;
  }

  private getRecoloredLayer(
    source: HTMLCanvasElement,
    item: ManifestItem,
    colorId: string | undefined,
    spec: SpriteGridSpec
  ): HTMLCanvasElement {
    const slot = categoryToColorSlot(item.category);
    if (!slot || !colorId) return source;
    const swatch = getColorSwatch(slot, colorId);
    if (!swatch) return source;

    const cacheKey = `${this.imageLoader.getVersion()}:${spec.width}x${spec.height}:${item.id}:${slot}:${swatch.id}`;
    if (spec.width <= 1344) {
      const existing = this.recolorCache.get(cacheKey);
      if (existing) {
        this.recolorCache.delete(cacheKey);
        this.recolorCache.set(cacheKey, existing);
        return existing;
      }
    }

    const recolored = applySelectiveRecolor(source, slot, swatch, item.id);
    if (spec.width <= 1344) {
      if (this.recolorCache.size >= this.maxRecolorEntries) {
        const oldest = this.recolorCache.keys().next().value;
        if (oldest) this.recolorCache.delete(oldest);
      }
      this.recolorCache.set(cacheKey, recolored);
    }
    return recolored;
  }

  /**
   * Generate a crisp 112×112 thumbnail for a manifest item, cropping from
   * the real loaded PNG sprite sheet (with optional chromatic tint applied)
   * or falling back to the procedural sheet automatically.
   */
  getItemThumbnail(item: ManifestItem, colorId?: string, skinColorId?: string): string {
    const thumbKey = `${this.imageLoader.getVersion()}:${item.id}:${colorId ?? 'o'}:${skinColorId ?? 'o'}`;
    const cachedThumb = this.thumbDataCache.get(thumbKey);
    if (cachedThumb) {
      this.thumbDataCache.delete(thumbKey);
      this.thumbDataCache.set(thumbKey, cachedThumb);
      return cachedThumb;
    }

    const spec = this.provider.getSpec();
    const realBaseRaw = this.getRealBaseCanvas(spec);
    const bodyItem = getItemsForCategory(this.manifest, 'body')[0];
    const realBase =
      realBaseRaw && bodyItem
        ? this.getRecoloredLayer(realBaseRaw, bodyItem, skinColorId, spec)
        : null;
    const mode = realBase ? 'aligned-to-real-base' : 'fallback';
    const rawLayer = item.assetUrl
      ? this.imageLoader.getCanvas(item.assetUrl, spec, item.frameTransform)
      : null;

    if (!rawLayer) {
      return this.provider.getItemThumbnail(item.category, item.assetKey, mode, realBase);
    }

    const layerCanvas = this.getRecoloredLayer(rawLayer, item, colorId, spec);

    const thumb = document.createElement('canvas');
    thumb.width = 112;
    thumb.height = 112;
    const ctx = thumb.getContext('2d');
    if (!ctx) return '';

    const scale = spec.frameWidth / 448;
    const srcFrameX = 0;
    const srcFrameY = item.category === 'mouth' ? spec.frameHeight * 2 : 0;

    let cropX = 118;
    let cropY = 48;
    let cropW = 212;
    let cropH = 212;
    if (item.category === 'mouth') {
      cropX = 156;
      cropY = 112;
      cropW = 132;
      cropH = 120;
    } else if (item.category === 'eyes') {
      cropX = 152;
      cropY = 92;
      cropW = 140;
      cropH = 124;
    } else if (item.category === 'hair') {
      cropX = 114;
      cropY = 26;
      cropW = 220;
      cropH = 210;
    } else if (item.category === 'shoes') {
      if (item.id === 'shoes-6') {
        cropX = 172;
        cropY = 302;
        cropW = 104;
        cropH = 74;
      } else {
        cropX = 156;
        cropY = 250;
        cropW = 136;
        cropH = 124;
      }
    } else if (item.category === 'bottom') {
      if (item.id === 'bottom-4') {
        cropX = 156;
        cropY = 224;
        cropW = 136;
        cropH = 120;
      } else {
        cropX = 142;
        cropY = 196;
        cropW = 164;
        cropH = 164;
      }
    } else if (item.category === 'underwearBottom') {
      cropX = 160;
      cropY = 236;
      cropW = 128;
      cropH = 140;
    } else if (item.category === 'onepiece') {
      cropX = 148;
      cropY = 174;
      cropW = 152;
      cropH = 152;
    } else if (item.category === 'top') {
      cropX = 142;
      cropY = 160;
      cropW = 164;
      cropH = 150;
    } else if (item.category === 'head') {
      if (item.id === 'head-2') {
        cropX = 56;
        cropY = 10;
        cropW = 336;
        cropH = 186;
      } else if (item.id === 'head-3') {
        cropX = 152;
        cropY = 104;
        cropW = 136;
        cropH = 112;
      } else {
        cropX = 136;
        cropY = 16;
        cropW = 176;
        cropH = 156;
      }
    } else if (item.category === 'hands') {
      cropX = 144;
      cropY = 196;
      cropW = 160;
      cropH = 144;
    }

    // Preserve aspect ratio cleanly inside the 104x104 thumbnail frame
    const boxSize = 104;
    const fitScale = Math.min(boxSize / cropW, boxSize / cropH);
    const drawW = cropW * fitScale;
    const drawH = cropH * fitScale;
    const destX = 4 + (boxSize - drawW) / 2;
    const destY = 4 + (boxSize - drawH) / 2;

    if (realBase && item.category !== 'body') {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(
        realBase,
        srcFrameX + cropX * scale,
        srcFrameY + cropY * scale,
        cropW * scale,
        cropH * scale,
        destX,
        destY,
        drawW,
        drawH
      );
      ctx.restore();
    }

    ctx.drawImage(
      layerCanvas,
      srcFrameX + cropX * scale,
      srcFrameY + cropY * scale,
      cropW * scale,
      cropH * scale,
      destX,
      destY,
      drawW,
      drawH
    );

    const dataUrl = thumb.toDataURL('image/png');
    if (this.thumbDataCache.size >= this.maxThumbEntries) {
      const oldest = this.thumbDataCache.keys().next().value;
      if (oldest) this.thumbDataCache.delete(oldest);
    }
    this.thumbDataCache.set(thumbKey, dataUrl);
    return dataUrl;
  }

  getCacheStats(): { entries: number; maxEntries: number; totalBakes: number } {
    return {
      entries: this.cache.size,
      maxEntries: this.maxEntries,
      totalBakes: this.bakeCount,
    };
  }

  /**
   * Bake all active layers in Z-order (0 -> 10 -> 20 -> 30 -> 40 -> 50 -> 60 -> 70 -> 80)
   * into a single sprite sheet once per appearance change (including custom color palettes).
   */
  bake(rawAppearance: CharacterAppearance, overrideSpec?: SpriteGridSpec): BakedCharacterSheet {
    const appearance = normalizeAppearance(rawAppearance, this.manifest);
    this.requestAppearanceAssets(appearance);
    const spec = overrideSpec ?? this.provider.getSpec();
    const realBaseSheet = this.getRealBaseCanvas(spec);
    const alignMode = realBaseSheet ? 'aligned-to-real-base' : 'fallback';
    const key = `${alignMode}:${this.imageLoader.getVersion()}:${spec.width}x${spec.height}:${appearanceKey(appearance)}`;

    if (!overrideSpec) {
      const cached = this.cache.get(key);
      if (cached) {
        this.cache.delete(key);
        this.cache.set(key, cached);
        return cached;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = spec.width;
    canvas.height = spec.height;
    const ctx = canvas.getContext('2d');
    let layerCount = 0;

    if (ctx) {
      ctx.clearRect(0, 0, spec.width, spec.height);
      for (const category of ORDERED_LAYERS) {
        const item = resolveLayerItem(category, appearance, this.manifest);
        if (!item) continue;

        let layerSheet: HTMLCanvasElement | null = null;
        if (item.assetUrl) {
          layerSheet = this.imageLoader.getCanvas(item.assetUrl, spec, item.frameTransform);
        }

        if (!layerSheet) {
          if (
            realBaseSheet &&
            (category === 'underwearTop' || category === 'underwearBottom')
          ) {
            continue;
          }
          layerSheet = this.provider.getSheet(
            category,
            item.assetKey,
            overrideSpec,
            alignMode
          );
        }

        // Apply selective per-layer recoloring (preserves outlines, sclera & white details)
        const slot = categoryToColorSlot(category);
        const colorId = slot ? appearance.colors?.[slot] : undefined;
        const finalSheet = this.getRecoloredLayer(layerSheet, item, colorId, spec);

        ctx.drawImage(finalSheet, 0, 0);
        layerCount++;
      }
    }

    const baked: BakedCharacterSheet = {
      key,
      width: spec.width,
      height: spec.height,
      cols: spec.cols,
      rows: spec.rows,
      frameWidth: spec.frameWidth,
      frameHeight: spec.frameHeight,
      footOffsetY: spec.footOffsetY,
      canvas,
      appearance,
      layerCount,
      bakedAtMs: performance.now(),
    };

    if (!overrideSpec) {
      this.bakeCount++;
      if (this.cache.size >= this.maxEntries) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey) this.cache.delete(oldestKey);
      }
      this.cache.set(key, baked);
    }

    return baked;
  }

  /**
   * Export canonical 2688×1512 BakedCharacterSheet PNG Blob for Woodheart Cafe transfer.
   */
  async exportFullResolutionBlob(appearance: CharacterAppearance): Promise<Blob | null> {
    const fullSheet = this.bake(appearance, FULL_SHEET_SPEC);
    return new Promise((resolve) => {
      fullSheet.canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  clear(): void {
    this.cache.clear();
    this.recolorCache.clear();
  }
}

/**
 * Single drawImage call per character per frame with foot-anchor alignment
 * and horizontal mirroring for left-facing movement.
 */
export function drawBakedCharacterFrame(
  ctx: CanvasRenderingContext2D,
  sheet: BakedCharacterSheet,
  row: number,
  col: number,
  footX: number,
  footY: number,
  displayHeightPx: number,
  facing: 'left' | 'right' = 'right'
): void {
  const rect = getFrameRect(row, col, {
    cols: sheet.cols,
    rows: sheet.rows,
    width: sheet.width,
    height: sheet.height,
    frameWidth: sheet.frameWidth,
    frameHeight: sheet.frameHeight,
    footOffsetY: sheet.footOffsetY,
  });

  const scale = displayHeightPx / sheet.frameHeight;
  const drawW = sheet.frameWidth * scale;
  const drawH = sheet.frameHeight * scale;
  const anchorY = sheet.footOffsetY * scale;

  ctx.save();
  ctx.translate(footX, footY);
  if (facing === 'left') {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(sheet.canvas, rect.sx, rect.sy, rect.sw, rect.sh, -drawW / 2, -anchorY, drawW, drawH);
  ctx.restore();
}
