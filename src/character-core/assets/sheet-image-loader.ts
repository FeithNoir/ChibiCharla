import { type ManifestItemFrameTransform, type SpriteGridSpec } from '../models/types';
import { stripStrayAlpha } from './procedural-sheets';

export type AssetLoadState = 'idle' | 'loading' | 'loaded' | 'error';

interface LoadedImageEntry {
  state: AssetLoadState;
  img: HTMLImageElement | null;
  scaledCache: Map<string, HTMLCanvasElement>;
}

/**
 * Loads real RGBA PNG/WebP sprite sheets asynchronously from /public/assets.
 * Cleans stray faint specks (alpha <= 8) strictly on in-memory copies.
 * Never throws on missing/broken assets — caller seamlessly falls back to procedural sheets.
 */
export class SheetImageLoader {
  private readonly entries = new Map<string, LoadedImageEntry>();
  private readonly listeners = new Set<() => void>();
  private version = 0;

  getVersion(): number {
    return this.version;
  }

  getState(url: string): AssetLoadState {
    return this.entries.get(url)?.state ?? 'idle';
  }

  isLoaded(url: string): boolean {
    return this.entries.get(url)?.state === 'loaded';
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.version++;
    for (const listener of this.listeners) {
      listener();
    }
  }

  /**
   * Kick off loading for a sprite-sheet URL (idempotent).
   */
  request(url: string): void {
    if (typeof window === 'undefined' || !url) return;
    const existing = this.entries.get(url);
    if (existing && (existing.state === 'loading' || existing.state === 'loaded' || existing.state === 'error')) {
      return;
    }

    const entry: LoadedImageEntry = {
      state: 'loading',
      img: null,
      scaledCache: new Map(),
    };
    this.entries.set(url, entry);

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        entry.state = 'error';
        this.emit();
        return;
      }
      entry.img = img;
      entry.state = 'loaded';
      this.emit();
    };
    img.onerror = () => {
      entry.img = null;
      entry.state = 'error';
      this.emit();
    };
    img.src = url;
  }

  /**
   * Returns a cleaned canvas copy of the loaded real sprite sheet at the requested spec,
   * optionally applying a per-frame centered scale/offset transform in memory,
   * or null if still loading / failed (so caller falls back to procedural sheet).
   */
  getCanvas(
    url: string,
    spec: SpriteGridSpec,
    transform?: ManifestItemFrameTransform
  ): HTMLCanvasElement | null {
    const entry = this.entries.get(url);
    if (!entry) {
      this.request(url);
      return null;
    }
    if (entry.state !== 'loaded' || !entry.img) {
      return null;
    }

    const txKey = transform
      ? `:s${transform.scale}x${transform.offsetX ?? 0}y${transform.offsetY ?? 0}`
      : '';
    const sizeKey = `${spec.width}x${spec.height}${txKey}`;
    const cached = entry.scaledCache.get(sizeKey);
    if (cached) return cached;

    const rawCanvas = document.createElement('canvas');
    rawCanvas.width = spec.width;
    rawCanvas.height = spec.height;
    const rawCtx = rawCanvas.getContext('2d', { willReadFrequently: true });
    if (!rawCtx) return null;

    rawCtx.imageSmoothingEnabled = true;
    rawCtx.imageSmoothingQuality = 'high';
    rawCtx.clearRect(0, 0, spec.width, spec.height);
    rawCtx.drawImage(entry.img, 0, 0, spec.width, spec.height);

    // Strip faint stray specks (alpha <= 8) strictly on the in-memory copy
    stripStrayAlpha(rawCanvas, 8);

    let resultCanvas = rawCanvas;

    if (
      transform &&
      (transform.scale !== 1 || transform.offsetX || transform.offsetY)
    ) {
      resultCanvas = document.createElement('canvas');
      resultCanvas.width = spec.width;
      resultCanvas.height = spec.height;
      const outCtx = resultCanvas.getContext('2d');
      if (outCtx) {
        outCtx.imageSmoothingEnabled = true;
        outCtx.imageSmoothingQuality = 'high';
        const imgData = rawCtx.getImageData(0, 0, spec.width, spec.height).data;
        const unitScale = spec.frameWidth / 448;
        const ox = (transform.offsetX ?? 0) * unitScale;
        const oy = (transform.offsetY ?? 0) * unitScale;
        const fw = spec.frameWidth;
        const fh = spec.frameHeight;

        for (let r = 0; r < spec.rows; r++) {
          for (let c = 0; c < spec.cols; c++) {
            const fx0 = c * fw;
            const fy0 = r * fh;
            let minX = fw;
            let minY = fh;
            let maxX = -1;
            let maxY = -1;

            for (let y = 0; y < fh; y++) {
              const rowOff = (fy0 + y) * spec.width * 4;
              for (let x = 0; x < fw; x++) {
                if (imgData[rowOff + (fx0 + x) * 4 + 3] > 8) {
                  if (x < minX) minX = x;
                  if (x > maxX) maxX = x;
                  if (y < minY) minY = y;
                  if (y > maxY) maxY = y;
                }
              }
            }

            if (maxX < 0) continue;
            const bw = maxX - minX + 1;
            const bh = maxY - minY + 1;
            const cx = minX + bw / 2;
            const cy = minY + bh / 2;
            const dw = bw * transform.scale;
            const dh = bh * transform.scale;

            outCtx.save();
            outCtx.beginPath();
            outCtx.rect(fx0, fy0, fw, fh);
            outCtx.clip();
            outCtx.drawImage(
              rawCanvas,
              fx0 + minX,
              fy0 + minY,
              bw,
              bh,
              fx0 + cx - dw / 2 + ox,
              fy0 + cy - dh / 2 + oy,
              dw,
              dh
            );
            outCtx.restore();
          }
        }
      }
    }

    // Cache half-size sheets; avoid retaining huge full-size export copies permanently
    if (spec.width <= 1344) {
      entry.scaledCache.set(sizeKey, resultCanvas);
    }
    return resultCanvas;
  }

  clear(): void {
    this.entries.clear();
  }
}
