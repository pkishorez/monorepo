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
  readonly mover: 'us' | 'person';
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

export const holdAt = (
  { keys, tops, isMeasured, start, most, view }: Geometry,
  scrollTop: number,
): Hold => {
  if (keys.length === 0 || most - scrollTop <= END_TOLERANCE_PX) return END;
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

export const scrollFor = (
  hold: Hold,
  { tops, start, most, view }: Geometry,
  indexOf: ReadonlyMap<string, number>,
): number => {
  if (hold.at === 'end') return most;
  const index = indexOf.get(hold.key);
  if (index === undefined) return most;
  const offset =
    hold.offset === 'middle'
      ? middleOf(view, tops[index + 1]! - tops[index]!)
      : hold.offset;
  return Math.min(Math.max(start + tops[index]! - offset, 0), most);
};

export const intend = (hold: Hold, now: number): Held => ({
  hold,
  mover: 'us',
  guardedUntil: now + GUARD_MS,
});

export const touched = (held: Held, here: Hold, isGliding: boolean): Held => ({
  hold: isGliding ? here : held.hold,
  mover: 'person',
  guardedUntil: 0,
});

export const scrolled = (
  held: Held,
  here: Hold,
  now: number,
  isGliding: boolean,
): { readonly held: Held; readonly isPutBack: boolean } => {
  if (held.mover === 'person')
    return { held: { ...held, hold: here }, isPutBack: false };
  return isGliding || now < held.guardedUntil
    ? { held: { ...held, guardedUntil: now + GUARD_MS }, isPutBack: true }
    : { held, isPutBack: false };
};

export const roomUnder = (
  { tops, view }: Pick<Geometry, 'tops' | 'view'>,
  foot: number,
  sent: number,
): number => {
  const height = tops[sent + 1]! - tops[sent]!;
  const under = tops[tops.length - 1]! - tops[sent]! + foot;
  return Math.max(0, view - middleOf(view, height) - under);
};
