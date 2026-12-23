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
          layerSheet = this.imageLoader.getCanvas(item.assetUrl, spec);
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
