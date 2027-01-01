import type { Placed } from '../story/index.ts';
import type { Pose } from './pose.ts';

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Box extends Size {
  readonly x: number;
  readonly y: number;
}

export interface Measures {
  readonly isTall: boolean;
  readonly small: (inRow: number) => Size;
  readonly gap: number;
  readonly down: number;
  readonly film: Size;
}

export type Rows = readonly (readonly [Placed, ...Placed[]])[];

export const FRAME = 12;
export const NAME = 58;
export const NESTED_ROW = 48;
export const LIFTED = { side: 14, top: 46, name: 46, edge: 10 };
const FILM = { width: 320, height: 220 };
const MOST = 1.7;

export const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share;

export const measuresFor = (stage: Size): Measures => {
  const isTall = stage.width < 560;
  const scale = Math.min(
    (stage.width - (isTall ? 16 : 80) - FRAME * 2) / FILM.width,
    (stage.height - (isTall ? 48 : 84) - NAME - FRAME - NESTED_ROW) /
      FILM.height,
    MOST,
  );
  return {
    isTall,
    small: (inRow) =>
      isTall
        ? {
            width: inRow > 2 ? (stage.width - 56) / 3 : inRow > 1 ? 136 : 172,
            height: 56,
          }
        : { width: inRow > 1 ? 180 : 220, height: 64 },
    gap: isTall ? 10 : 28,
    down: isTall ? 36 : 44,
    film: { width: FILM.width * scale, height: FILM.height * scale },
  };
};

const openSize = (one: Placed, { film }: Measures): Size => ({
  width: film.width + FRAME * 2,
  height: NAME + film.height + FRAME + (one.nested.length > 0 ? NESTED_ROW : 0),
});

export const layOut = (
  rows: Rows,
  pose: Pose,
  measures: Measures,
): ReadonlyMap<Placed, Box> => {
  const boxes = new Map<Placed, Box>();
  let y = 0;
  for (const row of rows) {
    const small = measures.small(row.length);
    const sizes = row.map((one) => {
      const open = openSize(one, measures);
      const grown = pose.grown.get(one) ?? 0;
      return {
        width: mix(small.width, open.width, grown),
        height: mix(small.height, open.height, grown),
      };
    });
    const seen = pose.seen.get(row[0]) ?? 0;
    const width = sizes.reduce(
      (sum, one) => sum + one.width,
      measures.gap * (row.length - 1),
    );
    const hidden = (1 - seen) * (small.height + measures.down) * 0.9;
    let x = -width / 2;
    row.forEach((one, i) => {
      const size = sizes[i] ?? small;
      boxes.set(one, { x, y: y - hidden, ...size });
      x += size.width + measures.gap;
    });
    const tallest = Math.max(...sizes.map(({ height }) => height));
    y += (tallest + measures.down) * seen;
  }
  return boxes;
};

export const around = (boxes: readonly Box[]): Box => {
  const x = Math.min(...boxes.map((one) => one.x));
  const y = Math.min(...boxes.map((one) => one.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((one) => one.x + one.width)) - x,
    height: Math.max(...boxes.map((one) => one.y + one.height)) - y,
  };
};

export const wire = (
  from: Box,
  to: Box,
  passed: readonly Box[],
  { down }: Measures,
): string => {
  const x = from.x + from.width / 2;
  const y = from.y + from.height;
  const toX = to.x + to.width / 2;
  const bend = down / 2;
  const last = `${toX} ${to.y - bend} ${toX} ${to.y}`;
  if (passed.length === 0) return `M${x} ${y}C${x} ${y + bend} ${last}`;
  const beside = around(passed);
  const side = beside.x + beside.width + 12;
  return `M${x} ${y}C${x} ${y + bend} ${side} ${y + bend} ${side} ${y + down}V${to.y - down}C${side} ${to.y - bend} ${last}`;
};
