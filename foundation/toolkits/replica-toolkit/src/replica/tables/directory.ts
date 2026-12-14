import { Effect } from 'effect';
import type {
  ReplicaStorageError,
  ReplicaStorageShape,
} from '../../contract/index.js';
import { signal } from './table/index.js';
import type { LiveTable, Signal, TableInspection } from './table/index.js';
import type { Keys, Selector } from './source/index.js';

const encodeKey = (value: string) => encodeURIComponent(value);

export const groupPathOf = (names: ReadonlyArray<string>, keys: Keys): string =>
  names.map((name) => `${name}/${encodeKey(keys[name] ?? '')}`).join('/');

export const tablePathOf = (
  names: ReadonlyArray<string>,
  keys: Keys,
  name: string,
): string => {
  const group = groupPathOf(names, keys);
  return group === '' ? encodeKey(name) : `${group}/${encodeKey(name)}`;
};

export const keysOfPath = (
  names: ReadonlyArray<string>,
  name: string,
  path: string,
): Keys | null => {
  const segments = path.split('/');
  if (segments.length !== names.length * 2 + 1) return null;
  if (segments.at(-1) !== encodeKey(name)) return null;
  const keys: Record<string, string> = {};
  for (const [at, group] of names.entries()) {
    if (segments[at * 2] !== group) return null;
    keys[group] = decodeURIComponent(segments[at * 2 + 1]!);
  }
  return keys;
};

export const isUnder = (path: string, under: string): boolean =>
  under === '' || path === under || path.startsWith(`${under}/`);

export const prefixOf = (
  names: ReadonlyArray<string>,
  selector: Selector,
): string => {
  const pinned: Record<string, string> = {};
  const kept: Array<string> = [];
  for (const name of names) {
    const wanted = selector[name];
    if (typeof wanted !== 'string') break;
    pinned[name] = wanted;
    kept.push(name);
  }
  return groupPathOf(kept, pinned);
};

export interface Directory {
  readonly tick: Signal<number>;
  readonly layout: () => number;
  readonly changed: () => void;
  readonly reshaped: () => void;
  readonly add: (table: LiveTable) => void;
  readonly remove: (table: LiveTable) => void;
  readonly under: (under: string) => ReadonlyArray<LiveTable>;
  readonly clear: (under: string) => Effect.Effect<void, ReplicaStorageError>;
  readonly closeIdle: (table: LiveTable) => Effect.Effect<void>;
  readonly inspect: () => ReadonlyArray<TableInspection>;
}

const makeDirectory = (storage: ReplicaStorageShape): Directory => {
  const tables = new Map<string, LiveTable>();
  const tick = signal(0);
  let layout = 0;
  const changed = () => tick.update((count) => count + 1);
  const reshaped = () => {
    layout += 1;
    changed();
  };
  const under = (path: string) =>
    Array.from(tables.values()).filter((table) => isUnder(table.path, path));

  const clear = (path: string) =>
    Effect.gen(function* () {
      const affected = under(path);
      yield* Effect.forEach(affected, (table) => table.suspend, {
        discard: true,
      });
      yield* storage.remove(path).pipe(
        Effect.ensuring(
          Effect.forEach(affected, (table) => table.resume, {
            discard: true,
          }),
        ),
      );
      reshaped();
    });

  return {
    tick,
    layout: () => layout,
    changed,
    reshaped,
    add: (table) => {
      tables.set(table.path, table);
      reshaped();
    },
    remove: (table) => {
      if (tables.get(table.path) === table) tables.delete(table.path);
    },
    under,
    clear,
    closeIdle: (table) =>
      Effect.suspend(() => (table.busy() ? Effect.void : table.close)),
    inspect: () => Array.from(tables.values(), (table) => table.inspect()),
  };
};

export const directoryOf = (storage: ReplicaStorageShape): Directory =>
  storage.local('@kestack/replica-toolkit/directory', () =>
    makeDirectory(storage),
  );
