import { Effect } from 'effect';
import type {
  RowFilter,
  StoredRow,
  StoredTable,
} from '../../../contract/index.js';

const fieldOf = (value: unknown, field: string): unknown =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[field]
    : undefined;

const same = (left: unknown, right: unknown): boolean =>
  Object.is(left, right) ||
  (left === null && right === undefined) ||
  (left === undefined && right === null);

const matches = (row: StoredRow, filter: RowFilter): boolean =>
  filter.values.some((tuple) =>
    filter.index.every((field, at) =>
      same(fieldOf(row.value, field), tuple[at]),
    ),
  );

export const scan = (
  rows: Iterable<StoredRow>,
  filter: RowFilter | undefined,
): ReadonlyArray<StoredRow> => {
  const all = [...rows];
  return filter === undefined ? all : all.filter((row) => matches(row, filter));
};

export const mapTable = (): StoredTable => {
  const rows = new Map<string, unknown>();
  const meta = new Map<string, unknown>();
  const stored = () => Array.from(rows, ([id, value]) => ({ id, value }));
  return {
    read: (filter) => Effect.sync(() => scan(stored(), filter)),
    get: (id) =>
      Effect.sync(() =>
        rows.has(id) ? { id, value: rows.get(id) } : undefined,
      ),
    meta: (key) => Effect.sync(() => meta.get(key)),
    write: (change) =>
      Effect.sync(() => {
        for (const row of change.put) rows.set(row.id, row.value);
        for (const id of change.remove) rows.delete(id);
        for (const [key, value] of Object.entries(change.meta))
          if (value === undefined) meta.delete(key);
          else meta.set(key, value);
      }),
  };
};
