type Heights = Map<string, number>;

export interface KnownHeights {
  readonly at: (width: number) => Heights;
}

const KEPT = 30;

const kept = new Map<string, KnownHeights>();

const makeHeights = (): KnownHeights => {
  const byWidth = new Map<number, Heights>();
  let last: Heights = new Map();
  return {
    at: (width) => {
      const known = byWidth.get(width) ?? new Map(last);
      byWidth.set(width, known);
      last = known;
      return known;
    },
  };
};

export const heightsOf = (id: string | undefined): KnownHeights => {
  if (id === undefined) return makeHeights();
  const known = kept.get(id) ?? makeHeights();
  kept.delete(id);
  kept.set(id, known);
  for (const oldest of kept.keys()) {
    if (kept.size <= KEPT) break;
    kept.delete(oldest);
  }
  return known;
};
