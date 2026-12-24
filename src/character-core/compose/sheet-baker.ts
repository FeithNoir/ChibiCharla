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

function resolveLayerItem(
  category: LayerCategory,
  appearance: CharacterAppearance,
  manifest: CharacterManifest
): ManifestItem | null {
  switch (category) {
    case 'body':
      return getItemsForCategory(manifest, 'body')[0] ?? null;
    case 'underwearBottom':
      return getItemsForCategory(manifest, 'underwearBottom')[0] ?? null;
    case 'underwearTop':
      return getItemsForCategory(manifest, 'underwearTop')[0] ?? null;
    case 'bottom':
      return getItemById(manifest, appearance.bottom) ?? null;
    case 'shoes':
      return getItemById(manifest, appearance.shoes) ?? null;
    case 'top':
      return getItemById(manifest, appearance.top) ?? null;
    case 'eyes':
      return getItemById(manifest, appearance.eyes) ?? null;
    case 'mouth':
      return getItemById(manifest, appearance.mouth) ?? null;
    case 'hair':
      return getItemById(manifest, appearance.hair) ?? null;
  }
}

/**
 * LRU Bake Cache keeping memory flat across large rooms
 * (default 30 desktop / 12 mobile baked character sheets).
 * Loads real PNG/WebP sprite sheets from manifest assetUrl paths first and
 * seamlessly falls back to procedural sheets if any image fails to load.
 */
export class CharacterSheetBaker {
  private readonly cache = new Map<string, BakedCharacterSheet>();
  private readonly maxEntries: number;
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
    this.provider =
      options?.provider ?? new ProceduralSheetProvider(options?.spec ?? HALF_SHEET_SPEC);
    this.imageLoader = options?.imageLoader ?? new SheetImageLoader();

    // When any real PNG finishes loading or falls back, clear bake cache & notify UI
    this.imageLoader.subscribe(() => {
      this.cache.clear();
      for (const listener of this.assetListeners) {
        listener();
      }
    });

    // Kick off non-blocking preload of real assets listed in manifest
    this.preloadRealAssets();
  }

  preloadRealAssets(): void {
    for (const item of this.manifest.items) {
      if (item.assetUrl) {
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

  /**
   * Generate a crisp 112×112 thumbnail for a manifest item, cropping frame (0,0)
   * from the real loaded PNG sprite sheet when available, or falling back to the
   * procedural sheet automatically.
   */
  getItemThumbnail(item: ManifestItem): string {
    const spec = this.provider.getSpec();
    const realBase = this.getRealBaseCanvas(spec);
    const mode = realBase ? 'aligned-to-real-base' : 'fallback';
    const realLayer = item.assetUrl
      ? this.imageLoader.getCanvas(item.assetUrl, spec, item.frameTransform)
      : null;

    if (!realLayer) {
      return this.provider.getItemThumbnail(item.category, item.assetKey, mode, realBase);
    }

    const thumb = document.createElement('canvas');
    thumb.width = 112;
    thumb.height = 112;
    const ctx = thumb.getContext('2d');
    if (!ctx) return '';

    const scale = spec.frameWidth / 448;
    // Use frame (2,0) for mouths so subtle closed smiles read clearly in thumbnails
    const srcFrameX = 0;
    const srcFrameY = item.category === 'mouth' ? spec.frameHeight * 2 : 0;

    // Smart focal crop in logical 448×378 space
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
      cropX = 156;
      cropY = 250;
      cropW = 136;
      cropH = 124;
    } else if (item.category === 'bottom') {
      cropX = 142;
      cropY = 196;
      cropW = 164;
      cropH = 164;
    } else if (item.category === 'top') {
      cropX = 142;
      cropY = 160;
      cropW = 164;
      cropH = 150;
    }

    if (realBase && item.category !== 'body') {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(
        realBase,
        srcFrameX + cropX * scale,
        srcFrameY + cropY * scale,
        cropW * scale,
        cropH * scale,
        4,
        4,
        104,
        104
      );
      ctx.restore();
    }

    ctx.drawImage(
      realLayer,
      srcFrameX + cropX * scale,
      srcFrameY + cropY * scale,
      cropW * scale,
      cropH * scale,
      4,
      4,
      104,
      104
    );

    return thumb.toDataURL('image/png');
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
   * into a single sprite sheet once per appearance change.
   * Uses real PNG sprite sheets when loaded; gracefully falls back to procedural sheets.
   */
  bake(rawAppearance: CharacterAppearance, overrideSpec?: SpriteGridSpec): BakedCharacterSheet {
    const appearance = normalizeAppearance(rawAppearance, this.manifest);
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
          // If real base loaded, skip drawing mismatched procedural underwear fallback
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

        ctx.drawImage(layerSheet, 0, 0);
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
