import { type AnimationState, type FrameRect, type SpriteGridSpec } from '../models/types';

export interface AnimationDefinition {
  row: number;
  startCol: number;
  frameCount: number;
  fps: number;
  loop: boolean;
  durationMs: number;
}

/**
 * Shared 6×4 sprite-sheet animation layout:
 * - Row 0: idle (6 frames, blink on frame 4 in eyes layer)
 * - Row 1: walk (6 frames facing right; mirror horizontally for left)
 * - Row 2: wave (6 frames)
 * - Row 3: celebrate (frames 0–3 jump/cheer, frame 4 cozy sit pose)
 */
export const ANIMATION_DEFS: Record<AnimationState, AnimationDefinition> = {
  idle: {
    row: 0,
    startCol: 0,
    frameCount: 6,
    fps: 4.5,
    loop: true,
    durationMs: 0,
  },
  walk: {
    row: 1,
    startCol: 0,
    frameCount: 6,
    fps: 9.5,
    loop: true,
    durationMs: 0,
  },
  wave: {
    row: 2,
    startCol: 0,
    frameCount: 6,
    fps: 7.5,
    loop: false,
    durationMs: 1400,
  },
  celebrate: {
    row: 3,
    startCol: 0,
    frameCount: 4,
    fps: 7.5,
    loop: false,
    durationMs: 1200,
  },
  sit: {
    row: 3,
    startCol: 4,
    frameCount: 1,
    fps: 1,
    loop: true,
    durationMs: 0,
  },
};

export function getFrameForState(
  state: AnimationState,
  elapsedMs: number
): { row: number; col: number } {
  const def = ANIMATION_DEFS[state];
  if (def.frameCount <= 1) {
    return { row: def.row, col: def.startCol };
  }
  const rawIndex = Math.floor((Math.max(0, elapsedMs) / 1000) * def.fps);
  const frameIndex = def.loop
    ? rawIndex % def.frameCount
    : Math.min(rawIndex, def.frameCount - 1);
  return { row: def.row, col: def.startCol + frameIndex };
}

export function getFrameRect(row: number, col: number, spec: SpriteGridSpec): FrameRect {
  const safeRow = Math.max(0, Math.min(spec.rows - 1, Math.floor(row)));
  const safeCol = Math.max(0, Math.min(spec.cols - 1, Math.floor(col)));
  return {
    sx: safeCol * spec.frameWidth,
    sy: safeRow * spec.frameHeight,
    sw: spec.frameWidth,
    sh: spec.frameHeight,
    row: safeRow,
    col: safeCol,
  };
}
