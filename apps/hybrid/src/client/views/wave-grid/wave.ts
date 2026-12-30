export const CELLS = 50;

export interface Wave {
  readonly column: number;
  readonly row: number;
  readonly bornAt: number;
  readonly force: number;
  readonly lastsMs: number;
}

const CELLS_PER_MS = 0.045;

const SPREAD = 60;

const RIPPLE = 0.75;

export const isAlive =
  (now: number) =>
  ({ bornAt, lastsMs }: Wave): boolean =>
    now - bornAt < lastsMs;

const heightAt = (
  { bornAt, force, lastsMs }: Wave,
  distance: number,
  now: number,
  travels: boolean,
) => {
  const age = now - bornAt;
  const behind = (travels ? age * CELLS_PER_MS : 0) - distance;
  return (
    force *
    (1 - age / lastsMs) ** 2 *
    Math.exp(-(behind * behind) / SPREAD) *
    Math.cos(behind * RIPPLE)
  );
};

export const drawWaves = (
  paint: CanvasRenderingContext2D,
  {
    size,
    waves,
    now,
    travels,
  }: {
    readonly size: number;
    readonly waves: ReadonlyArray<Wave>;
    readonly now: number;
    readonly travels: boolean;
  },
) => {
  const cell = size / CELLS;
  paint.clearRect(0, 0, size, size);
  for (let row = 0; row < CELLS; row++)
    for (let column = 0; column < CELLS; column++) {
      let height = 0;
      let x = column + 0.5;
      let y = row + 0.5;
      for (const wave of waves) {
        const dx = column - wave.column;
        const dy = row - wave.row;
        const distance = Math.hypot(dx, dy);
        const lift = heightAt(wave, distance, now, travels);
        height += lift;
        if (!travels || distance === 0) continue;
        x += (dx / distance) * lift * 0.7;
        y += (dy / distance) * lift * 0.7;
      }
      const shown = Math.min(1, Math.max(-0.6, height));
      paint.globalAlpha = Math.min(1, Math.max(0.06, 0.18 + shown * 0.82));
      paint.beginPath();
      paint.arc(
        x * cell,
        y * cell,
        cell * (0.17 + shown * 0.25),
        0,
        Math.PI * 2,
      );
      paint.fill();
    }
};
