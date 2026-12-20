export const activeIn = (
  keys: ReadonlyArray<string>,
  active: string | null,
): string | null =>
  active !== null && keys.includes(active) ? active : (keys[0] ?? null);

export const steppedIn = (
  keys: ReadonlyArray<string>,
  active: string | null,
  by: 1 | -1,
): string | null => {
  const now = activeIn(keys, active);
  if (now === null) return null;
  const at = keys.indexOf(now);
  return keys[(at + by + keys.length) % keys.length] ?? null;
};
