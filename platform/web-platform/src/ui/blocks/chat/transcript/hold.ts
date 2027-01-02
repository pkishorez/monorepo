import { indexAt } from './window.ts';

export type Hold =
  | { readonly at: 'end' }
  | {
      readonly at: 'message';
      readonly key: string;
      readonly offset: number | 'middle';
    };

export const END: Hold = { at: 'end' };

export interface Held {
  readonly hold: Hold;
  readonly guardedUntil: number;
}

export interface Geometry {
  readonly keys: ReadonlyArray<string>;
  readonly tops: Float64Array;
  readonly isMeasured: (key: string) => boolean;
  readonly start: number;
  readonly most: number;
  readonly view: number;
}

export const END_TOLERANCE_PX = 8;

const MIDDLE_LEAST_PX = 16;

const GUARD_MS = 250;

export const middleOf = (view: number, height: number) =>
  Math.max(MIDDLE_LEAST_PX, (view - height) / 2);

export const messageAt = (
  { keys, tops, isMeasured, start, view }: Geometry,
  scrollTop: number,
): Hold => {
  if (keys.length === 0) return END;
  const top = scrollTop - start;
  const atTop = indexAt(tops, top);
  let index = atTop;
  while (!isMeasured(keys[index]!) && tops[index + 1]! < top + view) index++;
  if (!isMeasured(keys[index]!)) index = atTop;
  return {
    at: 'message',
    key: keys[index]!,
    offset: start + tops[index]! - scrollTop,
  };
};

export const holdAt = (
  geometry: Geometry,
  scrollTop: number,
  isUp: boolean,
): Hold => {
  const below = geometry.most - scrollTop;
  return below < 1 || (!isUp && below <= END_TOLERANCE_PX)
    ? END
    : messageAt(geometry, scrollTop);
};

export const topFor = (
  hold: Hold,
  { tops, start, view }: Geometry,
  indexOf: ReadonlyMap<string, number>,
): number | null => {
  if (hold.at === 'end') return null;
  const index = indexOf.get(hold.key);
  if (index === undefined) return null;
  const offset =
    hold.offset === 'middle'
      ? middleOf(view, tops[index + 1]! - tops[index]!)
      : hold.offset;
  return start + tops[index]! - offset;
};

export const scrollFor = (
  hold: Hold,
  geometry: Geometry,
  indexOf: ReadonlyMap<string, number>,
): number => {
  const { most } = geometry;
  const top = topFor(hold, geometry, indexOf) ?? most;
  return Math.min(Math.max(top, 0), most);
};

export const intend = (hold: Hold, now: number): Held => ({
  hold,
  guardedUntil: now + GUARD_MS,
});

export const scrolled = (
  held: Held,
  here: Hold,
  now: number,
  isGliding: boolean,
): { readonly held: Held; readonly isPutBack: boolean } =>
  isGliding || now < held.guardedUntil
    ? { held: intend(held.hold, now), isPutBack: true }
    : { held: { ...held, hold: here }, isPutBack: false };

export const roomUnder = (
  { tops, view }: Pick<Geometry, 'tops' | 'view'>,
  foot: number,
  sent: number,
): number => {
  const height = tops[sent + 1]! - tops[sent]!;
  const under = tops[tops.length - 1]! - tops[sent]! + foot;
  return Math.max(0, view - middleOf(view, height) - under);
};
