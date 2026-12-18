/** How much of the screen a Tray takes: out of the way, half, or all of it. */
export type TraySize = 'min' | 'half' | 'full';

export type Stops = Readonly<Record<TraySize, number>>;

export const FLICK = 500;

const PROJECTION = 0.15;

const PAST = 24;

const HALF = 0.55;

export const stopsOf = (
  large: boolean,
  box: { readonly width: number; readonly height: number },
  screen: number,
): Stops =>
  large
    ? { full: 0, half: 0, min: box.width + PAST }
    : {
        full: 0,
        half: Math.round(Math.max(box.height - screen * HALF, 0)),
        min: box.height + PAST,
      };

const ORDER: ReadonlyArray<TraySize> = ['full', 'half', 'min'];

export const restOf = (
  at: number,
  velocity: number,
  stops: Stops,
): TraySize => {
  if (velocity >= FLICK) {
    return ORDER.find((size) => stops[size] > at) ?? 'min';
  }
  if (velocity <= -FLICK) {
    return ORDER.findLast((size) => stops[size] < at) ?? 'full';
  }
  const heading = at + velocity * PROJECTION;
  return ORDER.reduce((best, size) =>
    Math.abs(stops[size] - heading) < Math.abs(stops[best] - heading)
      ? size
      : best,
  );
};
