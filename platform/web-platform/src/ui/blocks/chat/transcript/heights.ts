type Heights = Map<string, number>;

const KEPT = 30;

const kept = new Map<string, Heights>();

export const heightsOf = (id: string | undefined): Heights => {
  if (id === undefined) return new Map();
  const known = kept.get(id) ?? new Map();
  kept.delete(id);
  kept.set(id, known);
  for (const oldest of kept.keys()) {
    if (kept.size <= KEPT) break;
    kept.delete(oldest);
  }
  return known;
};
