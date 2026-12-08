import { box, lattice, node } from '../pen/index.ts';
import type { Cloud, Label, V3 } from '../pen/index.ts';

/*
 * themes: one screen, every theme. Five small screens side by side, the
 * same layout in each: a bar, two lines of text, a button. Each is filled
 * as bright as its theme's background, so light ones read solid and dark
 * ones read as outlines. Their buttons pop in turn, left to right, as a
 * switch walking through the themes.
 */

const NAMES = ['light', 'dark', 'paper', 'midnight', 'forest'] as const;
const FILL = [0.9, 0.18, 0.7, 0.12, 0.28] as const;
const W = 0.3;
const H = 0.46;
const GAP = 0.08;
const X0 = -((NAMES.length - 1) * (W + GAP)) / 2;
const at = (k: number): V3 => [X0 + k * (W + GAP), 0, 0];

export function themes(c: Cloud): void {
  NAMES.forEach((_, k) => {
    const [x, y] = at(k);
    box(c, [x, y, 0], W, H, 0.04, 0.85);
    lattice(
      c,
      c.n * 0.02 * FILL[k]!,
      [x, y, 0],
      W - 0.05,
      H - 0.05,
      0.25 + FILL[k]! * 0.35,
    );
    // A bar, two lines of text and a button, the same in every theme.
    lattice(c, c.n * 0.003, [x, y + H / 2 - 0.06, 0], W - 0.08, 0.025, 1.1);
    lattice(c, c.n * 0.002, [x - 0.02, y + 0.06, 0], W - 0.12, 0.015, 0.9);
    lattice(c, c.n * 0.0015, [x - 0.04, y + 0.01, 0], W - 0.16, 0.015, 0.7);
    node(c, [x, y - H / 2 + 0.09, 0], 0.7, { at: 0.5 + k * 1.4 });
  });
}

export const themesLabels: readonly Label[] = NAMES.map((text, k) => ({
  text,
  at: [at(k)[0], -H / 2 - 0.1, 0],
}));
