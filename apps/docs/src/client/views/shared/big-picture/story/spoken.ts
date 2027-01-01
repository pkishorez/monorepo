import type { Moment } from './story.ts';

export interface Spoken {
  readonly at: number;
  readonly time: number;
}

type SecondsIn = (moment: Moment) => number;

export const secondsUpTo = (
  story: readonly Moment[],
  { at, time }: Spoken,
  secondsIn: SecondsIn,
): number =>
  story.slice(0, at).reduce((sum, moment) => sum + secondsIn(moment), time);

export const spokenAfter = (
  story: readonly Moment[],
  seconds: number,
  secondsIn: SecondsIn,
): Spoken => {
  let left = Math.max(0, seconds);
  for (const [at, moment] of story.entries()) {
    if (left < secondsIn(moment)) return { at, time: left };
    left -= secondsIn(moment);
  }
  const at = story.length - 1;
  const last = story[at];
  return { at, time: last ? secondsIn(last) : 0 };
};
