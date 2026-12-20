export interface Size {
  readonly width: number;
  readonly height: number;
}

export type Held = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export const SMALLEST: Size = { width: 320, height: 480 };

const within = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, Math.min(low, high)), high);

const along = (held: Held, more: string, less: string) =>
  held.includes(more) ? 1 : held.includes(less) ? -1 : 0;

export const fitted = (size: Size, room: Size): Size => ({
  width: Math.min(size.width, room.width),
  height: Math.min(size.height, room.height),
});

export const resized = ({
  start,
  held,
  dx,
  dy,
  room,
}: {
  readonly start: Size;
  readonly held: Held;
  readonly dx: number;
  readonly dy: number;
  readonly room: Size;
}): Size => ({
  width: within(
    start.width + 2 * dx * along(held, 'e', 'w'),
    SMALLEST.width,
    room.width,
  ),
  height: within(
    start.height + 2 * dy * along(held, 's', 'n'),
    SMALLEST.height,
    room.height,
  ),
});
