import type { Range, Word } from './words.ts';

export const STEP = 0.01;

export const SILENT = -90;

export interface Levels {
  readonly step: number;
  readonly start: number;
  readonly db: Float32Array;
}

export const levelsOf = (pcm: Int16Array, rate: number, start = 0): Levels => {
  const size = Math.max(1, Math.round(STEP * rate));
  const count = Math.ceil(pcm.length / size);
  const db = new Float32Array(count);
  for (let frame = 0; frame < count; frame++) {
    const first = frame * size;
    const last = Math.min(pcm.length, first + size);
    let energy = 0;
    for (let i = first; i < last; i++) {
      const sample = pcm[i]! / 32768;
      energy += sample * sample;
    }
    const mean = energy / Math.max(1, last - first);
    db[frame] = mean <= 0 ? SILENT : Math.max(SILENT, 10 * Math.log10(mean));
  }
  return { step: STEP, start, db };
};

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

export const frameOf = (levels: Levels, time: number) =>
  Math.max(
    0,
    Math.min(
      levels.db.length - 1,
      Math.floor((time - levels.start) / levels.step),
    ),
  );

const timeOf = (levels: Levels, frame: number) =>
  levels.start + frame * levels.step;

export const backgroundOf = (
  levels: Levels,
  words: ReadonlyArray<Word>,
): Background => {
  const all = Array.from(levels.db);
  const floor = percentile(all, 0.1);
  const spoken: Array<number> = [];
  for (const word of words)
    for (
      let frame = frameOf(levels, word.start);
      frame <= frameOf(levels, word.end);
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
  const first = frameOf(levels, time - around);
  const last = frameOf(levels, time + around);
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

export const loudOf = (levels: Levels, range: Range, above: number) => {
  const runs: Array<Range & { readonly level: number }> = [];
  let open: number | null = null;
  let energy = 0;
  let count = 0;
  const close = (frame: number) => {
    if (open === null) return;
    runs.push({
      start: timeOf(levels, open),
      end: timeOf(levels, frame),
      level: 10 * Math.log10(Math.max(1e-12, energy / Math.max(1, count))),
    });
    open = null;
    energy = 0;
    count = 0;
  };
  const last = frameOf(levels, range.end);
  for (let frame = frameOf(levels, range.start); frame < last; frame++) {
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

export const toFloat = (pcm: Int16Array): Float32Array => {
  const samples = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i]! / 32768;
  return samples;
};

export const LONGEST_PIECE = 20;

const SHORTEST_PIECE = 10;

export const pieces = (
  duration: number,
  quietest: (from: number, to: number) => number,
  longest = LONGEST_PIECE,
  shortest = SHORTEST_PIECE,
): Array<Range> => {
  const found: Array<Range> = [];
  let start = 0;
  while (duration - start > longest) {
    const at = quietest(start + shortest, start + longest);
    found.push({ start, end: at });
    start = at;
  }
  if (duration - start > 0) found.push({ start, end: duration });
  return found;
};

export const quietestBetween = (levels: Levels, from: number, to: number) => {
  const span = Math.round(0.2 / levels.step);
  const first = frameOf(levels, from);
  const last = frameOf(levels, to);
  if (last - first <= span) return (from + to) / 2;
  let sum = 0;
  for (let i = first; i < first + span; i++) sum += 10 ** (levels.db[i]! / 10);
  let best = sum;
  let bestAt = first;
  for (let i = first + span; i < last; i++) {
    sum += 10 ** (levels.db[i]! / 10) - 10 ** (levels.db[i - span]! / 10);
    if (sum < best) {
      best = sum;
      bestAt = i - span + 1;
    }
  }
  return timeOf(levels, bestAt + span / 2);
};
