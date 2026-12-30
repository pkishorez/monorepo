import { isLand } from './land.ts';
import { RADIANS } from './sphere.ts';

export const STEP = 1.6;

export const COLUMNS = 360 / STEP;

export const ROWS = 90;

export const SOUTH = -60;

const EDGE_ROWS = 2;

export const ringAt = (row: number) => Math.cos((SOUTH + row * STEP) * RADIANS);

export type Dot = {
  readonly sin: number;
  readonly cos: number;
  readonly cell: number;
  readonly nextCell: number;
  readonly past: number;
  readonly isLand: boolean;
};

export type DotRow = {
  readonly up: number;
  readonly ring: number;
  readonly dots: ReadonlyArray<Dot>;
};

export const dotRows = (): ReadonlyArray<DotRow> => {
  let index = 0;
  return Array.from({ length: ROWS - 2 * EDGE_ROWS }, (_, at) => {
    const row = at + EDGE_ROWS;
    const ring = ringAt(row);
    const count = Math.round(COLUMNS * ring);
    return {
      up: Math.sin((SOUTH + row * STEP) * RADIANS),
      ring,
      dots: Array.from({ length: count }, (__, dot) => {
        const turn = dot / count;
        const column = turn * COLUMNS;
        const whole = Math.floor(column);
        const angle = (turn * 360 - 180) * RADIANS;
        return {
          sin: Math.sin(angle),
          cos: Math.cos(angle),
          cell: row * COLUMNS + whole,
          nextCell: row * COLUMNS + ((whole + 1) % COLUMNS),
          past: column - whole,
          isLand: isLand(index++),
        };
      }),
    };
  });
};
