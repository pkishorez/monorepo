import type { EntryStored } from '../../../../../../tables.ts';

const NAMES = ['title', 'name'] as const;

const ABOUT_MAX = 120;

const DEEPEST = 12;

const namesIn = (
  value: unknown,
  wanted: ReadonlySet<string>,
  found: Map<string, string>,
  depth = 0,
): void => {
  if (depth > DEEPEST) return;
  if (typeof value === 'string') {
    if (!/^\s*[{[]/.test(value)) return;
    try {
      namesIn(JSON.parse(value), wanted, found, depth + 1);
    } catch {
      return;
    }
    return;
  }
  if (typeof value !== 'object' || value === null) return;
  if (!Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const id = record['id'];
    const name = NAMES.map((key) => record[key]).find(
      (each): each is string => typeof each === 'string' && each.trim() !== '',
    );
    if (typeof id === 'string' && wanted.has(id) && name !== undefined)
      found.set(id, name.trim().slice(0, ABOUT_MAX));
  }
  for (const each of Object.values(value))
    namesIn(each, wanted, found, depth + 1);
};

export const aboutOf = (
  args: Readonly<Record<string, unknown>>,
  entries: ReadonlyArray<EntryStored>,
): string | null => {
  const wanted = new Set(
    Object.values(args).filter(
      (each): each is string => typeof each === 'string' && each !== '',
    ),
  );
  const found = new Map<string, string>();
  for (const { kind, data } of entries)
    if (kind === 'agent') namesIn(data, wanted, found);
  return [...found.values()][0] ?? null;
};
