import type { Chapter } from './chapters.ts';

export function progress(
  chapters: readonly Chapter[],
  scrollY: number,
  focus: number,
): number {
  const middle = scrollY + focus;
  const last = chapters.length - 1;
  const first = Math.max(chapters[0]?.middle ?? 0, focus);
  if (last <= 0 || middle <= first) return 0;
  for (let k = 0; k < last; k++) {
    const from = k === 0 ? first : chapters[k]!.middle;
    const to = chapters[k + 1]!.middle;
    if (middle < to) return k + (middle - from) / Math.max(to - from, 1);
  }
  return last;
}

const SHARE_HELD_AT_EACH_END = 0.07;

export function blendOf(f: number): number {
  const x = Math.min(
    Math.max(
      (f - SHARE_HELD_AT_EACH_END) / (1 - 2 * SHARE_HELD_AT_EACH_END),
      0,
    ),
    1,
  );
  return 0.5 * x + 0.5 * x * x * (3 - 2 * x);
}
