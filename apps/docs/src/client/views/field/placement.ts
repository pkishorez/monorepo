import type { Side } from './chapters.ts';

export type Spot = {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
};

export const WIDE = 1024;

export function room(height: number): { top: number; bottom: number } {
  return {
    top: 64,
    bottom: Math.max(0.4 * height, Math.min(0.55 * height, height - 380)),
  };
}

export function place(side: Side, width: number, height: number): Spot {
  const aspect = width / height;
  if (width < WIDE) {
    const { top, bottom } = room(height);
    return {
      x: 0,
      y: 1 - (top + bottom) / height,
      scale: Math.min(0.42, aspect * 0.8, ((bottom - top) / height) * 0.9),
    };
  }
  if (side === 'center') {
    return { x: 0, y: 0, scale: Math.min(0.74, aspect * 0.55) };
  }
  const half = aspect / 2;
  return {
    x: side === 'right' ? half : -half,
    y: 0,
    scale: Math.min(0.6, half * 0.7),
  };
}
