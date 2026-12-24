import type { Levels } from '../../media/contract/index.ts';

const LONGEST = 20;
const SHORTEST = 10;
const QUIET_SPAN = 0.2;

const frameAt = (levels: Levels, time: number) =>
  Math.max(0, Math.min(levels.db.length - 1, Math.floor(time / levels.step)));

const quietest = (levels: Levels, from: number, to: number) => {
  const span = Math.round(QUIET_SPAN / levels.step);
  const first = frameAt(levels, from);
  const last = frameAt(levels, to);
  if (last - first <= span) return (from + to) / 2;
  const power = (frame: number) => 10 ** (levels.db[frame]! / 10);
  let sum = 0;
  for (let frame = first; frame < first + span; frame++) sum += power(frame);
  let least = sum;
  let at = first;
  for (let frame = first + span; frame < last; frame++) {
    sum += power(frame) - power(frame - span);
    if (sum < least) {
      least = sum;
      at = frame - span + 1;
    }
  }
  return (at + span / 2) * levels.step;
};

export const speechPieces = (levels: Levels) => {
  const seconds = levels.db.length * levels.step;
  const found: Array<{ readonly start: number; readonly end: number }> = [];
  let start = 0;
  while (seconds - start > LONGEST) {
    const end = quietest(levels, start + SHORTEST, start + LONGEST);
    found.push({ start, end });
    start = end;
  }
  if (seconds > start) found.push({ start, end: seconds });
  return found;
};
