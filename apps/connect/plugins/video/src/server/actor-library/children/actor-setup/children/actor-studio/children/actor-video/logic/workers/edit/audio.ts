import type { Range } from '../../../../../../../../../../../contract/index.ts';

export const LONGEST_PIECE = 20;

const SHORTEST_PIECE = 10;

const QUIET_WINDOW = 0.2;

const QUIET_STEP = 0.01;

export const pieces = (
  duration: number,
  silences: ReadonlyArray<Range>,
  quietest: (from: number, to: number) => number,
  longest = LONGEST_PIECE,
  shortest = SHORTEST_PIECE,
): Array<Range> => {
  const found: Array<Range> = [];
  let start = 0;
  while (duration - start > longest) {
    const low = start + shortest;
    const limit = start + longest;
    let cut: number | null = null;
    for (const silence of silences) {
      if (silence.end <= low || silence.start >= limit) continue;
      const middle = (silence.start + silence.end) / 2;
      const at = Math.min(limit, Math.max(low, middle));
      if (cut === null || at > cut) cut = at;
    }
    const at = cut ?? quietest(low, limit);
    found.push({ start, end: at });
    start = at;
  }
  if (duration - start > 0) found.push({ start, end: duration });
  return found;
};

export const quietest = (
  pcm: Int16Array,
  rate: number,
  from: number,
  to: number,
  window = QUIET_WINDOW,
): number => {
  const step = Math.max(1, Math.round(QUIET_STEP * rate));
  const first = Math.max(0, Math.floor(from * rate));
  const last = Math.min(pcm.length, Math.ceil(to * rate));
  const blocks: Array<number> = [];
  for (let at = first; at < last; at += step) {
    let energy = 0;
    const end = Math.min(last, at + step);
    for (let i = at; i < end; i++) energy += pcm[i]! * pcm[i]!;
    blocks.push(energy);
  }
  const span = Math.max(1, Math.round(window / QUIET_STEP));
  if (blocks.length <= span) return (from + to) / 2;
  let sum = 0;
  for (let i = 0; i < span; i++) sum += blocks[i]!;
  let best = sum;
  let bestAt = 0;
  for (let i = span; i < blocks.length; i++) {
    sum += blocks[i]! - blocks[i - span]!;
    if (sum < best) {
      best = sum;
      bestAt = i - span + 1;
    }
  }
  return (first + (bestAt + span / 2) * step) / rate;
};

export const toFloat = (pcm: Int16Array): Float32Array => {
  const samples = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i]! / 32768;
  return samples;
};
