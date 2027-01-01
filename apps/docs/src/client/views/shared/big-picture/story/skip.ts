import type { Moment } from './story.ts';

export interface Spoken {
  readonly at: number;
  readonly time: number;
}

const STILL_TO_HEAR = 1;

export const skipWithinTopic = (
  story: readonly Moment[],
  from: Spoken,
  by: number,
  secondsIn: (moment: Moment) => number,
): Spoken => {
  const now = story[from.at];
  const parts = story.flatMap((moment, at) =>
    moment.topic === now?.topic &&
    (moment.place === 'whole') === (now.place === 'whole')
      ? [{ at, seconds: secondsIn(moment) }]
      : [],
  );
  const all = parts.reduce((sum, { seconds }) => sum + seconds, 0);
  const before = parts.reduce(
    (sum, { at, seconds }) => (at < from.at ? sum + seconds : sum),
    from.time,
  );
  const last = Math.max(0, all - STILL_TO_HEAR);
  if (by > 0 && before >= last) return from;
  let left = Math.min(last, Math.max(0, before + by));
  for (const { at, seconds } of parts) {
    if (left < seconds) return { at, time: left };
    left -= seconds;
  }
  return from;
};
