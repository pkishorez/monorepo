import type { Range } from '../../../../../../../../../../contract/index.ts';

export const LEAD_IN = 2;
export const LEAD_OUT = 1.5;

export const LONG_CUT = 30;
export const HEAD = 20;
export const TAIL = 5;

export interface ClipPlan {
  readonly ranges: ReadonlyArray<Range>;
  readonly removed: ReadonlyArray<Range>;
}

export const clipPlan = (cut: Range, duration: number): ClipPlan => {
  const start = Math.max(0, Math.min(cut.start, duration));
  const end = Math.max(start, Math.min(cut.end, duration));
  const from = Math.max(0, start - LEAD_IN);
  const to = Math.min(duration, end + LEAD_OUT);
  if (end - start <= LONG_CUT)
    return {
      ranges: [{ start: from, end: to }],
      removed: [{ start: start - from, end: end - from }],
    };
  const head = { start: from, end: start + HEAD };
  const tail = { start: end - TAIL, end: to };
  const joint = head.end - head.start;
  return {
    ranges: [head, tail],
    removed: [
      { start: start - from, end: joint },
      { start: joint, end: joint + TAIL },
    ],
  };
};
