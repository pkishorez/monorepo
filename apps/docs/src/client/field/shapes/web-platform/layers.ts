import { Kind, box, lattice, message, node } from '../pen/index.ts';
import type { Cloud, Label, V3 } from '../pen/index.ts';

/*
 * layers: three floors, each built only from the ones under it. The
 * foundations are the widest and solid, components narrower on top of
 * them, blocks narrower still. A piece leaves each floor for the one above
 * and lands with a pop, so the eye climbs from tokens to a screen.
 */

const FLOORS: ReadonlyArray<{ at: V3; w: number; fill: number }> = [
  { at: [0, -0.5, 0], w: 1.5, fill: 1 },
  { at: [0, 0, 0], w: 1.12, fill: 0.62 },
  { at: [0, 0.5, 0], w: 0.74, fill: 0.36 },
];
const H = 0.28;
const FLIGHT = 0.6;
/** When a piece leaves each of the two lower floors, in seconds. */
const LEAVES = [0.5, 2.2] as const;

export function layers(c: Cloud): void {
  FLOORS.forEach(({ at, w, fill }) => {
    box(c, at, w, H, 0.05, 0.9);
    lattice(c, c.n * 0.03 * fill * w, at, w - 0.12, H - 0.1, 0.35 + fill * 0.5);
  });
  for (let k = 0; k < 2; k++) {
    const from: V3 = [
      FLOORS[k]!.at[0] + (k === 0 ? -0.3 : 0.24),
      FLOORS[k]!.at[1] + H / 2,
      0,
    ];
    const to: V3 = [from[0] * 0.4, FLOORS[k + 1]!.at[1] - H / 2, 0];
    message(
      c,
      from,
      [to[0] - from[0], to[1] - from[1]],
      LEAVES[k]!,
      FLIGHT,
      Kind.glide,
    );
    node(c, [to[0], FLOORS[k + 1]!.at[1], 0], 0.8, {
      at: LEAVES[k]! + 0.12 + FLIGHT,
    });
  }
}

export const layersLabels: readonly Label[] = [
  { text: 'Blocks', at: [FLOORS[2]!.w / 2 + 0.2, FLOORS[2]!.at[1], 0] },
  { text: 'Components', at: [FLOORS[1]!.w / 2 + 0.25, FLOORS[1]!.at[1], 0] },
  { text: 'Foundations', at: [FLOORS[0]!.w / 2 + 0.25, FLOORS[0]!.at[1], 0] },
];
