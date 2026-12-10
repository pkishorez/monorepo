import { MARKS } from './marks.ts';
import type { MarkId } from './marks.ts';

/*
 * A mark on its tile, as SVG text: the tile in one colour, the picture in
 * the other, and nothing else. A theme gives the two colours, its text
 * colour for the tile and its page colour for the picture, and how round
 * the corners are.
 */

export type Tone = {
  /** The tile's colour: the theme's text colour. */
  readonly tile: string;
  /** The picture's colour: the theme's page colour. */
  readonly ink: string;
  /** The corner radius on the 20 × 20 grid. */
  readonly radius: number;
};

/** The corners a site's tiles have, on the 20 × 20 grid. */
export const TILE_RADIUS = 4.6;

/** A theme's corner radius in rem, as the tile's corner on the 20 × 20 grid: the rounder the theme, the rounder its tiles. */
export const radiusOf = (rem: number): number =>
  Math.round((TILE_RADIUS + Math.max(0, rem - 0.375) * 4.64) * 10) / 10;

/** The mark on its tile, filling the whole square, as a favicon is. */
export const tileSvg = (id: MarkId, tone: Tone): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" rx="${tone.radius}" fill="${tone.tile}"/><g color="${tone.ink}">${MARKS[id].body}</g></svg>`;

/** The mark on a tile inside a margin, as a macOS app icon is drawn: 824 of 1024, with the corners Apple's grid gives. */
export const appIconSvg = (id: MarkId, tone: Omit<Tone, 'radius'>): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect x="100" y="100" width="824" height="824" rx="185" fill="${tone.tile}"/><g color="${tone.ink}" transform="translate(100 100) scale(41.2)">${MARKS[id].body}</g></svg>`;

/** The mark with room around it, as Android's maskable icon needs: the picture inside the middle 80%. */
export const maskableSvg = (id: MarkId, tone: Omit<Tone, 'radius'>): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" fill="${tone.tile}"/><g color="${tone.ink}" transform="translate(2 2) scale(.8)">${MARKS[id].body}</g></svg>`;
