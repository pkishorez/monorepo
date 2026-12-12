export const ROW = 32;
export const TOP = 96;
const CHROME = 8 + 2;
const ROWS = { least: 5, most: 11 } as const;

export const rowsFor = (height: number): number =>
  Math.max(
    ROWS.least,
    Math.min(ROWS.most, Math.floor((height * 0.62 - TOP - CHROME) / ROW)),
  );

export const windowFrom = (
  count: number,
  shown: number,
  marked: number,
  from?: number,
): number => {
  const most = Math.max(0, count - shown);
  const clamp = (at: number) => Math.max(0, Math.min(at, most));
  if (from === undefined) return clamp(marked - Math.floor(shown / 2));
  const at = clamp(from);
  if (marked < at + 1) return clamp(marked - 1);
  if (marked > at + shown - 2) return clamp(marked - shown + 2);
  return at;
};
