import {
  Kind,
  WAIT,
  ball,
  box,
  message,
  popping,
  rippling,
  roundRect,
  sec,
  stroke,
} from '../shared/pen/index.ts';
import type { Cloud, Label, Motion, V3 } from '../shared/pen/index.ts';

const SIZE = 0.44;
const GAP = 0.62;
const AT: readonly V3[] = [
  [-GAP, 0, 0],
  [0, 0, 0],
  [GAP, 0, 0],
];
const DOTS_PER_SIDE = 4;
const FLIGHT = 0.7;

const BUILDS = [{ sent: 0.8, until: 7.6 }] as const;
const PACKAGES_BUILT = 2;
const OUTLINE_DRAWN_AFTER = 0.5;
const FILL = 0.35;
const RING = 0.95;

const lands = (sent: number) => sent + WAIT + FLIGHT;

function dots(
  c: Cloud,
  at: V3,
  motion: (i: number, j: number) => Motion | undefined,
): void {
  const inner = SIZE * 0.5;
  for (let i = 0; i < DOTS_PER_SIDE; i++)
    for (let j = 0; j < DOTS_PER_SIDE; j++)
      ball(
        c,
        c.n * 0.0012,
        [
          at[0] + ((i + 0.5) / DOTS_PER_SIDE - 0.5) * inner,
          at[1] - ((j + 0.5) / DOTS_PER_SIDE - 0.5) * inner,
          0,
        ],
        0.006,
        0.9,
        motion(i, j),
      );
}

export function outro(c: Cloud): void {
  const sends = popping(sec(BUILDS[0].sent), AT[PACKAGES_BUILT - 1]!, 1, 0.1);
  for (let k = 0; k < PACKAGES_BUILT; k++) {
    const pops = k === PACKAGES_BUILT - 1 ? () => sends : undefined;
    box(c, AT[k]!, SIZE, SIZE, 0.07, 1.1, pops);
    dots(c, AT[k]!, () => (k === PACKAGES_BUILT - 1 ? sends : undefined));
  }

  BUILDS.forEach((build, k) => {
    const at = AT[k + PACKAGES_BUILT]!;
    const from = AT[k + PACKAGES_BUILT - 1]!;
    const landed = lands(build.sent);

    box(c, at, SIZE, SIZE, 0.07, 0.22);

    box(c, at, SIZE, SIZE, 0.07, 1, (u): Motion => {
      const start = landed + OUTLINE_DRAWN_AFTER * u;
      return [Kind.gather, sec(start), sec(build.until - start), 0.03, 0];
    });
    dots(c, at, (i, j): Motion => {
      const start = landed + FILL + (i + j) * 0.05;
      return [Kind.gather, sec(start), sec(build.until - start), 0.08, 0];
    });
    const ring = rippling(sec(landed + RING), at, 1, 0.05);
    stroke(
      c,
      c.n * 0.03,
      roundRect(at, SIZE + 0.04, SIZE + 0.04, 0.08),
      0.8,
      () => ring,
    );

    message(
      c,
      [from[0] + SIZE / 2 + 0.02, 0, 0],
      [at[0] - from[0] - SIZE - 0.04, 0],
      build.sent,
      FLIGHT,
    );
  });
}

export const outroLabels: readonly Label[] = [
  { text: 'kabuki', at: [AT[0]![0], SIZE / 2 + 0.1, 0] },
  { text: 'std-toolkit', at: [AT[1]![0], SIZE / 2 + 0.1, 0] },
];
