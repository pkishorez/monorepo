import { Effect } from 'effect';
import { TableSnapshot, type TableSource } from '../../../../snapshot/index.js';
import type { JsonValue, StoredItem } from '../table-contract/index.js';
import type { TableMode } from './refusal.js';
import { splitTableSnapshot } from './split.js';

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export const canonical = (value: JsonValue): string =>
  JSON.stringify(value, (_, each: unknown) =>
    typeof each === 'object' && each !== null && !Array.isArray(each)
      ? Object.fromEntries(
          Object.entries(each).sort(([a], [b]) => compare(a, b)),
        )
      : each,
  );

const captured = new WeakMap<object, TableSnapshot>();

export const captureTable = (table: TableSource): TableSnapshot => {
  const key = 'meta' in table ? table.meta : table;
  const found = captured.get(key);
  if (found !== undefined) return found;
  const snapshot = TableSnapshot.capture(table);
  captured.set(key, snapshot);
  return snapshot;
};

const hashes = new WeakMap<TableSnapshot, Map<string, Promise<string>>>();

const sha256 = async (text: string) => {
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
};

export const snapshotHash = (
  snapshot: TableSnapshot,
  localIndexOrder: readonly string[] = [],
): Effect.Effect<string> =>
  Effect.promise(() => {
    const byOrder = hashes.get(snapshot) ?? new Map<string, Promise<string>>();
    hashes.set(snapshot, byOrder);
    const order = JSON.stringify(localIndexOrder);
    const found = byOrder.get(order);
    if (found !== undefined) return found;
    const {
      snapshot: record,
      entities,
      versions,
    } = splitTableSnapshot(snapshot, 'persistent', localIndexOrder);
    const table = { ...record, mode: null, hash: null };
    const hash = sha256(
      canonical({
        snapshot: table,
        entities,
        versions,
      } as unknown as JsonValue),
    );
    byOrder.set(order, hash);
    return hash;
  });

export const isCurrent = (
  record: StoredItem | null,
  hash: string,
  mode: TableMode,
): boolean =>
  record !== null &&
  !record.meta._d &&
  record.data.hash === hash &&
  record.data.mode === mode;
