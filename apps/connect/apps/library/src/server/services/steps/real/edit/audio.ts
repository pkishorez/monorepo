import type { Levels } from '../../services/media/contract/index.ts';
import type { Range, Word } from './words.ts';

const SILENT = -90;

const percentile = (values: ReadonlyArray<number>, at: number) => {
  if (values.length === 0) return SILENT;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(at * sorted.length))]!;
};

export interface Background {
  readonly floor: number;
  readonly speech: number;
  readonly quiet: number;
  readonly busy: boolean;
}

const BUSY_BELOW = 18;

export const frameAt = (levels: Levels, time: number) =>
  Math.max(
    0,
    Math.min(
      levels.db.length - 1,
      Math.floor((time - levels.start) / levels.step),
    ),
  );

const timeAt = (levels: Levels, frame: number) =>
  levels.start + frame * levels.step;

export const soundBackground = (
  levels: Levels,
  words: ReadonlyArray<Word>,
): Background => {
  const all = Array.from(levels.db);
  const floor = percentile(all, 0.1);
  const spoken: Array<number> = [];
  for (const word of words)
    for (
      let frame = frameAt(levels, word.start);
      frame <= frameAt(levels, word.end);
      frame++
    )
      spoken.push(levels.db[frame]!);
  const speech =
    spoken.length === 0 ? percentile(all, 0.7) : percentile(spoken, 0.5);
  const gap = Math.max(0, speech - floor);
  return {
    floor,
    speech,
    quiet: floor + Math.min(12, Math.max(4, gap * 0.35)),
    busy: gap < BUSY_BELOW,
  };
};

export const levelAt = (levels: Levels, time: number, around = 0.02) => {
  const first = frameAt(levels, time - around);
  const last = frameAt(levels, time + around);
  let energy = 0;
  for (let frame = first; frame <= last; frame++)
    energy += 10 ** (levels.db[frame]! / 10);
  return 10 * Math.log10(Math.max(1e-12, energy / (last - first + 1)));
};

export const quietestIn = (
  levels: Levels,
  candidates: ReadonlyArray<number>,
): number | null => {
  let best: number | null = null;
  let bestLevel = Infinity;
  for (const time of candidates) {
    const level = levelAt(levels, time);
    if (level < bestLevel - 0.5) {
      best = time;
      bestLevel = level;
    }
  }
  return best;
};

export const loudRuns = (levels: Levels, range: Range, above: number) => {
  const runs: Array<Range & { readonly level: number }> = [];
  let open: number | null = null;
  let energy = 0;
  let count = 0;
  const close = (frame: number) => {
    if (open === null) return;
    runs.push({
      start: timeAt(levels, open),
      end: timeAt(levels, frame),
      level: 10 * Math.log10(Math.max(1e-12, energy / Math.max(1, count))),
    });
    open = null;
    energy = 0;
    count = 0;
  };
  const last = frameAt(levels, range.end);
  for (let frame = frameAt(levels, range.start); frame < last; frame++) {
    const db = levels.db[frame]!;
    if (db > above) {
      if (open === null) open = frame;
      energy += 10 ** (db / 10);
      count += 1;
    } else close(frame);
  }
  close(last);
  return runs;
};
