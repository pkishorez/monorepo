import { MARKS } from './marks.ts';
import type { MarkId } from './marks.ts';

export type Tone = {
  readonly tile: string;
  readonly ink: string;
  readonly radius: number;
};

export const TILE_RADIUS = 4.6;

export const radiusOf = (rem: number): number =>
  Math.round((TILE_RADIUS + Math.max(0, rem - 0.375) * 4.64) * 10) / 10;

export const tileSvg = (id: MarkId, tone: Tone): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" rx="${tone.radius}" fill="${tone.tile}"/><g color="${tone.ink}">${MARKS[id].body}</g></svg>`;

const APPLE_ICON = { canvas: 1024, margin: 100, tile: 824, radius: 185 };

export const appIconSvg = (id: MarkId, tone: Omit<Tone, 'radius'>): string => {
  const { canvas, margin, tile, radius } = APPLE_ICON;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas} ${canvas}"><rect x="${margin}" y="${margin}" width="${tile}" height="${tile}" rx="${radius}" fill="${tone.tile}"/><g color="${tone.ink}" transform="translate(${margin} ${margin}) scale(${tile / 20})">${MARKS[id].body}</g></svg>`;
};

export const maskableSvg = (id: MarkId, tone: Omit<Tone, 'radius'>): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" fill="${tone.tile}"/><g color="${tone.ink}" transform="translate(2 2) scale(.8)">${MARKS[id].body}</g></svg>`;
