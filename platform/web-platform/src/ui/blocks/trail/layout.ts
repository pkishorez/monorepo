const SHARE = 0.55;
const NARROWEST = 360;
const WIDEST = 760;
const STRIP = 40;
const STRIPS_SHARE = 2 / 3;

const STEP_BACK = 0.05;
const MOST_STEPS_BACK = 3;
const BEFORE = 0.7;
const SECOND = 0.25;
const UNDER_CURSOR = 16;

export interface Place {
  readonly left: number;
  readonly scale: number;
  readonly seen: number;
}

export interface Layout {
  readonly width: number;
  readonly places: ReadonlyArray<Place>;
}

export type Align = 'start' | 'center';

const widthIn = (room: number) =>
  Math.round(Math.min(Math.max(room * SHARE, NARROWEST), WIDEST, room - STRIP));

const sum = (all: ReadonlyArray<number>) =>
  all.reduce((total, one) => total + one, 0);

export function layout({
  room,
  count,
  front,
  cursor,
  align,
}: {
  readonly room: number;
  readonly count: number;
  readonly front: number;
  readonly cursor: number | null;
  readonly align: Align;
}): Layout {
  const width = widthIn(room);
  const newest = count - 1;
  const scales = Array.from(
    { length: count },
    (_, level) => 1 - STEP_BACK * Math.min(newest - level, MOST_STEPS_BACK),
  );
  const strip = Math.min(
    STRIP,
    ((room - width) * STRIPS_SHARE) / Math.max(newest, 1),
  );
  const steps = Array.from({ length: newest }, () => strip);
  const widen = (level: number, part: number) => {
    const now = steps[level];
    if (now === undefined) return;
    const spare = room - width - sum(steps);
    steps[level] =
      now + Math.max(Math.min(width * scales[level]! * part - now, spare), 0);
  };
  widen(newest - 1, BEFORE);
  widen(newest - 2, SECOND);

  const spare = Math.max(room - width - sum(steps), 0);
  const from = align === 'center' ? spare / 2 : 0;
  const lefts = scales.map((_, level) => from + sum(steps.slice(0, level)));

  if (front < newest) {
    const wide = width * scales[front]!;
    const missed =
      cursor === null ? 0 : cursor + UNDER_CURSOR - lefts[front]! - wide;
    lefts[front] = lefts[front]! + Math.max(missed, 0);
    const aside = Math.max(lefts[front]! + wide - lefts[front + 1]!, 0);
    for (let level = front + 1; level < count; level++)
      lefts[level] = Math.min(
        lefts[level]! + aside,
        room - strip * (count - level),
      );
  }

  return {
    width,
    places: scales.map((scale, level) => {
      const left = lefts[level]!;
      return {
        left: Math.round(left),
        scale,
        seen: Math.min((lefts[level + 1] ?? room) - left, width * scale),
      };
    }),
  };
}
