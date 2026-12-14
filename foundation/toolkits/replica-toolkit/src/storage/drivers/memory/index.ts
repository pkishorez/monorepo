import { Effect } from 'effect';
import type { StorageDriver, StoredTable } from '../../../contract/index.js';
import { mapTable } from './table.js';

export { mapTable, scan } from './table.js';

export const memoryStore = (): MemoryStore => new Map();

export const memoryDriver = (
  store: MemoryStore,
  prefix: string,
): StorageDriver => {
  const tablesOf = () => {
    const found = store.get(prefix) ?? new Map<string, StoredTable>();
    store.set(prefix, found);
    return found;
  };

  return {
    engine: 'memory',
    prefix,
    open: (spec) =>
      Effect.sync(() => {
        const tables = tablesOf();
        const found = tables.get(spec.path) ?? mapTable();
        tables.set(spec.path, found);
        return found;
      }),
    list: Effect.sync(() => [...(store.get(prefix)?.keys() ?? [])]),
    drop: (path) =>
      Effect.sync(() => {
        const tables = store.get(prefix);
        tables?.delete(path);
        if (tables?.size === 0) store.delete(prefix);
      }),
  };
};

export type MemoryStore = Map<string, Map<string, StoredTable>>;
