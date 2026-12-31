import { Effect } from 'effect';
import type { Scope, Stream } from 'effect';
import type {
  Broadcast,
  Lock,
  ReplicaStorageError,
  Table,
} from '../../../contract/index.js';
import { makeHandle } from './handle.js';
import { makeRows } from './rows.js';
import type { Listener } from './rows.js';
import { filterOf, layoutOf } from './stored.js';
import { covers, makePartitions } from './sync/index.js';
import type {
  Fork,
  Lease,
  PartitionDef,
  PartKey,
  PartStatus,
  RowCodec,
} from './sync/index.js';

export type Keys = Readonly<Record<string, string>>;

export interface Versions {
  readonly versioned: boolean;
  readonly newer: (current: object | undefined, row: object) => boolean;
  readonly kept: <E>(
    rows: ReadonlyArray<object>,
    known: (row: object) => Effect.Effect<object | undefined, E>,
  ) => Effect.Effect<ReadonlyArray<object>, E>;
}

export interface Kept {
  readonly persist: boolean;
  readonly open: (spec: {
    readonly path: string;
    readonly shape: string;
    readonly indexes: ReadonlyArray<ReadonlyArray<string>>;
  }) => Effect.Effect<Table, ReplicaStorageError, Scope.Scope>;
  readonly list: (
    under: string,
  ) => Effect.Effect<ReadonlyArray<string>, ReplicaStorageError>;
  readonly lock: Lock | null;
  readonly broadcast: Broadcast | null;
}

export interface TableConfig {
  readonly name: string;
  readonly kind: 'collection' | 'single';
  readonly rows: RowCodec<any>;
  readonly partitions: ReadonlyArray<PartitionDef<any, any, any>>;
  readonly gate: ((keys: Keys) => Stream.Stream<boolean, never, any>) | null;
  readonly gcTime: number;
  readonly staleTime: number | null;
  readonly versions: Versions;
  readonly fingerprint: string;
  readonly indexes: ReadonlyArray<ReadonlyArray<string>>;
}

export interface TableHost {
  readonly config: TableConfig;
  readonly kept: Kept;
  readonly scope: Scope.Scope;
  readonly fork: Fork;
  readonly now: () => number;
  readonly changed: () => void;
  readonly opened: () => void;
  readonly idle: () => void;
}

export interface PartInspection {
  readonly pkey: string;
  readonly key: PartKey;
  readonly status: PartStatus;
  readonly readers: number;
}

export interface TableInspection {
  readonly path: string;
  readonly name: string;
  readonly kind: 'collection' | 'single';
  readonly persist: boolean;
  readonly size: number;
  readonly parts: ReadonlyArray<PartInspection>;
}

export interface LiveTable {
  readonly path: string;
  readonly keys: Keys;
  readonly lease: (
    key: PartKey,
    syncs: boolean,
  ) => Effect.Effect<Lease, never, Scope.Scope>;
  readonly held: () => ReadonlyArray<PartKey>;
  readonly ids: Effect.Effect<ReadonlyArray<string>, ReplicaStorageError>;
  readonly write: (
    put: ReadonlyArray<object>,
    remove: ReadonlyArray<string>,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly begin: () => number;
  readonly confirm: (
    began: number,
    put: ReadonlyArray<object>,
    remove: ReadonlyArray<string>,
  ) => Effect.Effect<{ readonly outdated: boolean }, ReplicaStorageError>;
  readonly insert: (
    put: ReadonlyArray<object>,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly update: (
    id: string,
    change: (row: object) => object,
  ) => Effect.Effect<void, ReplicaStorageError>;
  readonly row: (id: string) => object | undefined;
  readonly watch: (listener: Listener) => () => void;
  readonly refresh: (
    keys: ReadonlyArray<PartKey>,
  ) => Effect.Effect<ReadonlyArray<Effect.Effect<void>>, ReplicaStorageError>;
  readonly older: (keys: ReadonlyArray<PartKey>) => Effect.Effect<void>;
  readonly refreshStale: Effect.Effect<void>;
  readonly reload: Effect.Effect<void>;
  readonly suspend: Effect.Effect<void>;
  readonly resume: Effect.Effect<void>;
  readonly busy: () => boolean;
  readonly retire: (forget: () => boolean) => Effect.Effect<boolean>;
  readonly inspect: () => TableInspection;
}

export const makeTable = (
  host: TableHost,
  path: string,
  keys: Keys,
): LiveTable => {
  const { config, kept } = host;
  const layout = layoutOf(config.rows, config.partitions);

  const handle = makeHandle({
    open: kept.open({
      path,
      shape: config.fingerprint,
      indexes: config.indexes,
    }),
    scope: host.scope,
    path,
    heard: (change) => rows.heard(change),
    removed: () => void host.fork(Effect.andThen(suspend, resume)),
    opened: host.opened,
  });

  const readOf = (key: PartKey) =>
    Effect.flatMap(handle.table, (opened) => {
      const filter = filterOf(config.partitions, key);
      if (filter === undefined || !('id' in filter)) return opened.read(filter);
      return Effect.map(opened.get(filter.id), (row) =>
        row === undefined ? [] : [row],
      );
    });

  const partitions = makePartitions({
    name: `${path}@${config.fingerprint}`,
    keys,
    partitions: config.partitions,
    rows: config.rows,
    gate: config.gate,
    gcTime: config.gcTime,
    staleTime: config.staleTime,
    lock: kept.lock,
    broadcast: kept.broadcast,
    fork: host.fork,
    now: host.now,
    changed: host.changed,
    evicted: () => void host.fork(evicted),
    held: (key) =>
      new Map(
        Array.from(rows.all()).filter(([id, row]) =>
          covers(config.partitions, key, id, row),
        ),
      ),
    read: (key, current) => rows.load(readOf(key), current),
    meta: (key) => Effect.flatMap(handle.table, (opened) => opened.meta(key)),
    save: (put, remove, meta, missing) =>
      rows.write(
        put,
        remove,
        meta,
        missing === undefined
          ? undefined
          : {
              ids: missing.ids,
              gone: (id, row) =>
                covers(config.partitions, missing.key, id, row),
            },
      ),
  });

  const rows = makeRows({
    codec: config.rows,
    versions: config.versions,
    layout,
    table: handle.table,
    close: handle.close,
    covered: partitions.covers,
    meta: partitions.heard,
    changed: host.changed,
  });

  const evicted = Effect.gen(function* () {
    yield* rows.prune;
    if (partitions.parts().length === 0) host.idle();
  });

  const suspend = Effect.gen(function* () {
    yield* partitions.suspend;
    yield* rows.drop;
    host.changed();
  });

  const resume = partitions.resume;

  const reload = Effect.suspend(() => {
    const live = partitions.parts().filter((part) => part.status.get().loaded);
    if (live.length === 0) return Effect.void;
    const read = Effect.map(
      Effect.forEach(live, (part) => readOf(part.key)),
      (found) => found.flat(),
    );
    return rows.reload(read);
  }).pipe(Effect.ignore);

  const inspect = (): TableInspection => ({
    path,
    name: config.name,
    kind: config.kind,
    persist: kept.persist,
    size: rows.size(),
    parts: partitions.parts().map((part) => ({
      pkey: part.pkey,
      key: part.key,
      status: part.status.get(),
      readers: part.readers(),
    })),
  });

  return {
    path,
    keys,
    lease: partitions.acquire,
    held: () => partitions.parts().map((part) => part.key),
    ids: Effect.flatMap(handle.table, (opened) =>
      Effect.map(opened.read(), (stored) => stored.map(({ id }) => id)),
    ),
    write: (put, remove) => rows.write(put, remove),
    begin: rows.begin,
    confirm: rows.confirm,
    insert: rows.insert,
    update: rows.update,
    row: rows.get,
    watch: rows.watch,
    refresh: (wanted) => Effect.forEach(wanted, partitions.refresh),
    older: (wanted) =>
      Effect.forEach(wanted, partitions.older, { discard: true }),
    refreshStale: Effect.ignore(partitions.refreshStale),
    reload,
    suspend,
    resume,
    busy: () => partitions.parts().length > 0,
    retire: rows.retire,
    inspect,
  };
};
