import { arrow, box, lattice, node, ring, segment } from '../pen/index.ts';
import type { Cloud, Label, V3 } from '../pen/index.ts';

/*
 * density: one control, sized by what reaches it. On the left, a button
 * at 36px under a mouse's fine point; on the right, the same button at
 * 44px under a fingertip's wide ring. The arrow between is the pointer
 * changing, never the width of the screen.
 */

const MOUSE: V3 = [-0.55, 0, 0];
const TOUCH: V3 = [0.55, 0, 0];
const W = 0.62;
/** 36px and 44px, as heights here. */
const FINE = 0.2;
const COARSE = 0.245;

function button(c: Cloud, at: V3, h: number): void {
  box(c, at, W, h, h / 2, 0.95);
  lattice(c, c.n * 0.004, at, W * 0.45, 0.022, 1.1);
}

export function density(c: Cloud): void {
  button(c, MOUSE, FINE);
  button(c, TOUCH, COARSE);
  // The mouse's point, and the fingertip's ring with its pop.
  node(c, [MOUSE[0] + 0.16, MOUSE[1] - 0.02, 0], 0.55, { at: 0.8, repeats: 2 });
  ring(c, [TOUCH[0] + 0.12, TOUCH[1] - 0.03, 0], 0.11, 0.7);
  node(c, [TOUCH[0] + 0.12, TOUCH[1] - 0.03, 0], 0.8, { at: 5.3, repeats: 2 });
  arrow(c, segment([-0.15, 0, 0], [0.15, 0, 0]), 0.3, 0.45);
}

export const densityLabels: readonly Label[] = [
  { text: 'mouse · 36px', at: [MOUSE[0], MOUSE[1] - 0.26, 0] },
  { text: 'touch · 44px', at: [TOUCH[0], TOUCH[1] - 0.28, 0] },
  { text: 'pointer', kind: 'note', at: [0, 0.1, 0] },
];
