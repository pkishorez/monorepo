import { Kind, box, lattice, message, node } from '../pen/index.ts';
import type { Cloud, Label, V3 } from '../pen/index.ts';

/*
 * shell: a screen composed of blocks. On the left the App Shell on a wide
 * screen: a rail of entries, the current one's panel, and the page, rows
 * of a List in it. On the right the same app on a phone: the page, and the
 * panel come up as a drawer from the bottom. A press on the rail lands on
 * the panel, then the page; on the phone the drawer pops.
 */

const RAIL: V3 = [-0.92, 0, 0];
const PANEL: V3 = [-0.6, 0, 0];
const PAGE: V3 = [0.02, 0, 0];
const PHONE: V3 = [0.8, 0, 0];
const H = 0.9;

export function shell(c: Cloud): void {
  box(c, RAIL, 0.12, H, 0.03, 0.8);
  [0.3, 0.15, 0, -0.15].forEach((y, k) =>
    node(
      c,
      [RAIL[0], y, 0],
      0.45,
      k === 1 ? { at: 0.5, repeats: 1 } : undefined,
    ),
  );
  box(c, PANEL, 0.44, H, 0.03, 0.75);
  for (let k = 0; k < 5; k++)
    lattice(
      c,
      c.n * 0.0025,
      [PANEL[0], 0.32 - k * 0.12, 0],
      0.3,
      0.02,
      k === 1 ? 1.2 : 0.6,
    );
  box(c, PAGE, 0.72, H, 0.03, 0.85);
  for (let k = 0; k < 6; k++)
    lattice(c, c.n * 0.003, [PAGE[0], 0.34 - k * 0.13, 0], 0.58, 0.022, 0.65);
  message(
    c,
    [RAIL[0] + 0.06, 0.15, 0],
    [PANEL[0] - RAIL[0] - 0.08, 0],
    0.7,
    0.4,
    Kind.glide,
  );
  message(
    c,
    [PANEL[0] + 0.22, 0.2, 0],
    [PAGE[0] - PANEL[0] - 0.3, 0.12],
    1.6,
    0.5,
    Kind.glide,
  );
  node(c, [PAGE[0] - 0.2, 0.34, 0], 0.6, { at: 2.3 });

  box(c, PHONE, 0.34, 0.66, 0.06, 0.9);
  for (let k = 0; k < 3; k++)
    lattice(c, c.n * 0.002, [PHONE[0], 0.22 - k * 0.1, 0], 0.24, 0.018, 0.55);
  box(c, [PHONE[0], -0.18, 0], 0.3, 0.26, 0.04, 0.8);
  lattice(c, c.n * 0.003, [PHONE[0], -0.2, 0], 0.2, 0.1, 0.7);
  node(c, [PHONE[0], -0.07, 0], 0.5, { at: 4.6 });
}

export const shellLabels: readonly Label[] = [
  { text: 'rail', at: [RAIL[0], -H / 2 - 0.1, 0] },
  { text: 'panel', at: [PANEL[0], -H / 2 - 0.1, 0] },
  { text: 'page', at: [PAGE[0], -H / 2 - 0.1, 0] },
  { text: 'drawer', at: [PHONE[0], -0.43, 0] },
];
