import { type SpriteGridSpec } from '../models/types';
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
   * or null if still loading / failed (so caller falls back to procedural sheet).
   */
  getCanvas(url: string, spec: SpriteGridSpec): HTMLCanvasElement | null {
    const entry = this.entries.get(url);
    if (!entry) {
      this.request(url);
      return null;
    }
    if (entry.state !== 'loaded' || !entry.img) {
      return null;
    }

    const sizeKey = `${spec.width}x${spec.height}`;
    const cached = entry.scaledCache.get(sizeKey);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = spec.width;
    canvas.height = spec.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, spec.width, spec.height);
    ctx.drawImage(entry.img, 0, 0, spec.width, spec.height);

    // Strip faint stray specks (alpha <= 8) strictly on the in-memory copy
    stripStrayAlpha(canvas, 8);

    // Cache half-size sheets; avoid retaining huge full-size export copies permanently
    if (spec.width <= 1344) {
      entry.scaledCache.set(sizeKey, canvas);
    }
    return canvas;
  }

  clear(): void {
    this.entries.clear();
  }
}
