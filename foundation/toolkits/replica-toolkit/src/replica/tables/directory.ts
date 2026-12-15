import { Effect, Exit, Fiber, Scope, Stream } from 'effect';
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

export interface Owner {
  readonly definition: object;
  readonly stored: boolean;
  readonly added: (table: LiveTable) => void;
  readonly idle: (table: LiveTable) => void;
  readonly evicted: (table: LiveTable) => void;
}

export interface Directory {
  readonly tick: Signal<number>;
  readonly layout: () => number;
  readonly changed: () => void;
  readonly relisted: () => void;
  readonly open: (
    owner: Owner,
    path: string,
    make: (home: Scope.Scope) => LiveTable,
  ) => LiveTable;
  readonly owned: (owner: Owner) => ReadonlyArray<LiveTable>;
  readonly under: (under: string) => ReadonlyArray<LiveTable>;
  readonly idle: (table: LiveTable) => void;
  readonly join: (owner: Owner) => void;
  readonly leave: (owner: Owner) => Effect.Effect<void>;
  readonly clear: (under: string) => Effect.Effect<void, ReplicaStorageError>;
  readonly inspect: () => ReadonlyArray<TableInspection>;
}

interface Entry {
  readonly table: LiveTable;
  readonly definition: object;
  readonly stored: boolean;
  readonly home: Scope.Closeable;
  readonly owners: Set<Owner>;
}

const CLEARED = '@kestack/replica-toolkit/cleared';

const conflict = (path: string) =>
  new Error(`two definitions open the table ${path}`);

const makeDirectory = (storage: ReplicaStorageShape): Directory => {
  const entries = new Map<string, Entry>();
  const members = new Set<Owner>();
  const tick = signal(0);
  let layout = 0;
  let listening: Fiber.Fiber<void> | null = null;
  const changed = () => tick.update((count) => count + 1);
  const relisted = () => {
    layout += 1;
    changed();
  };
  const tables = (keep: (entry: Entry) => boolean) =>
    Array.from(entries.values())
      .filter(keep)
      .map(({ table }) => table);
  const under = (path: string) =>
    tables(({ table }) => isUnder(table.path, path));
  const owned = (owner: Owner) => tables(({ owners }) => owners.has(owner));

  const open = (
    owner: Owner,
    path: string,
    make: (home: Scope.Scope) => LiveTable,
  ) => {
    const found = entries.get(path);
    if (found !== undefined) {
      if (found.definition !== owner.definition) throw conflict(path);
      if (found.owners.has(owner)) return found.table;
      found.owners.add(owner);
      owner.added(found.table);
      return found.table;
    }
    const home = Scope.makeUnsafe();
    const table = make(home);
    entries.set(path, {
      table,
      definition: owner.definition,
      stored: owner.stored,
      home,
      owners: new Set([owner]),
    });
    relisted();
    owner.added(table);
    return table;
  };

  const reset = <E>(
    affected: ReadonlyArray<LiveTable>,
    during: Effect.Effect<void, E>,
  ) =>
    Effect.gen(function* () {
      yield* Effect.forEach(affected, (table) => table.suspend, {
        discard: true,
      });
      yield* during.pipe(
        Effect.ensuring(
          Effect.forEach(affected, (table) => table.resume, {
            discard: true,
          }),
        ),
      );
      relisted();
    });

  const clear = (path: string) =>
    Effect.andThen(
      reset(under(path), storage.remove(path)),
      storage.broadcast.send(CLEARED, path),
    );

  const heard = Stream.runForEach(storage.broadcast.listen(CLEARED), (path) =>
    typeof path === 'string'
      ? reset(
          tables(({ table, stored }) => !stored && isUnder(table.path, path)),
          Effect.void,
        )
      : Effect.void,
  );

  const forget = (entry: Entry) => () => {
    const { table } = entry;
    if (entries.get(table.path) !== entry || table.busy()) return false;
    entries.delete(table.path);
    for (const owner of entry.owners) owner.evicted(table);
    changed();
    return true;
  };

  const evict = (table: LiveTable): Effect.Effect<void> =>
    Effect.suspend(() => {
      const entry = entries.get(table.path);
      if (entry?.table !== table || table.busy()) return Effect.void;
      return Effect.flatMap(table.retire(forget(entry)), (gone) =>
        gone ? Scope.close(entry.home, Exit.void) : evict(table),
      );
    });

  const idle = (table: LiveTable) => {
    const entry = entries.get(table.path);
    if (entry?.table !== table) return;
    for (const owner of entry.owners) owner.idle(table);
    Effect.runFork(evict(table));
  };

  const join = (owner: Owner) => {
    members.add(owner);
    if (listening === null) listening = Effect.runFork(heard);
  };

  const leave = (owner: Owner) =>
    Effect.suspend(() => {
      members.delete(owner);
      const closing: Array<Entry> = [];
      for (const entry of entries.values())
        if (entry.owners.delete(owner) && entry.owners.size === 0)
          closing.push(entry);
      for (const { table } of closing) entries.delete(table.path);
      const stop = members.size === 0 ? listening : null;
      if (stop !== null) listening = null;
      changed();
      return Effect.andThen(
        Effect.forEach(
          closing,
          ({ table, home }) =>
            Effect.andThen(table.suspend, Scope.close(home, Exit.void)),
          { discard: true },
        ),
        stop === null ? Effect.void : Fiber.interrupt(stop),
      );
    });

  return {
    tick,
    layout: () => layout,
    changed,
    relisted,
    open,
    owned,
    under,
    idle,
    join,
    leave,
    clear,
    inspect: () => Array.from(entries.values(), ({ table }) => table.inspect()),
  };
};

export const directoryOf = (storage: ReplicaStorageShape): Directory =>
  storage.local('@kestack/replica-toolkit/directory', () =>
    makeDirectory(storage),
  );
