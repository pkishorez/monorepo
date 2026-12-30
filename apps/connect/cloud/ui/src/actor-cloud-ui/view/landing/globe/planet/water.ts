import { COLUMNS, ROWS, SOUTH, STEP, ringAt } from './grid.ts';
import { RADIANS } from './sphere.ts';

const CELLS = COLUMNS * ROWS;

const SPEED = 0.1;

const MOST_ACROSS = 0.42;

const NARROWEST = 0.3;

const SPREAD = 0.05;

const KEEPS = 0.976;

const REACH = 2.6;

const TICK = 1 / 60;

export type Water = {
  readonly height: Float32Array;
  readonly drop: (
    place: { readonly lon: number; readonly lat: number },
    push: number,
    width?: number,
  ) => void;
  readonly heightAt: (place: {
    readonly lon: number;
    readonly lat: number;
  }) => number;
  readonly run: (seconds: number) => void;
};

const columnAt = (lon: number) =>
  ((((lon + 180) / STEP) % COLUMNS) + COLUMNS) % COLUMNS;

export const stillWater = (): Water => {
  const height = new Float32Array(CELLS);
  const speed = new Float32Array(CELLS);
  const change = new Float32Array(CELLS);
  const across = Array.from({ length: ROWS }, (_, row) =>
    Math.min(MOST_ACROSS, SPEED / ringAt(row) ** 2),
  );
  let owed = 0;

  const tick = () => {
    for (let row = 1; row < ROWS - 1; row++) {
      const start = row * COLUMNS;
      const pull = across[row]!;
      for (let column = 0; column < COLUMNS; column++) {
        const here = start + column;
        const west = column === 0 ? here + COLUMNS - 1 : here - 1;
        const east = column === COLUMNS - 1 ? start : here + 1;
        const south = here - COLUMNS;
        const north = here + COLUMNS;
        change[here] =
          pull * (height[west]! + height[east]! - 2 * height[here]!) +
          SPEED * (height[south]! + height[north]! - 2 * height[here]!) +
          SPREAD *
            (speed[west]! +
              speed[east]! +
              speed[south]! +
              speed[north]! -
              4 * speed[here]!);
      }
    }
    for (let here = COLUMNS; here < CELLS - COLUMNS; here++) {
      speed[here] = (speed[here]! + change[here]!) * KEEPS;
      height[here] = height[here]! + speed[here]!;
    }
  };

  return {
    height,
    drop: ({ lon, lat }, push, width = 2.6) => {
      const ring = Math.max(NARROWEST, Math.cos(lat * RADIANS));
      const column = (lon + 180) / STEP;
      const row = (lat - SOUTH) / STEP;
      const tall = width * REACH;
      const wide = tall / ring;
      const from = Math.max(1, Math.ceil(row - tall));
      const to = Math.min(ROWS - 2, Math.floor(row + tall));
      for (let y = from; y <= to; y++)
        for (let x = Math.ceil(column - wide); x <= column + wide; x++) {
          const far =
            (((x - column) * ring) ** 2 + (y - row) ** 2) / width ** 2;
          const cell = y * COLUMNS + (((x % COLUMNS) + COLUMNS) % COLUMNS);
          speed[cell] = speed[cell]! - push * (1 - far) * Math.exp(-far);
        }
    },
    heightAt: ({ lon, lat }) =>
      height[
        Math.round((lat - SOUTH) / STEP) * COLUMNS +
          (Math.round(columnAt(lon)) % COLUMNS)
      ] ?? 0,
    run: (seconds) => {
      owed += seconds;
      while (owed >= TICK) {
        tick();
        owed -= TICK;
      }
    },
  };
};
