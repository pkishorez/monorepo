import { Context, Deferred, Effect, Exit, Layer } from 'effect';
import type { Broadcaster, Entity } from '../../../core/index.js';
import type { StdTable, StdTableService } from '../../../db/index.js';
import {
  partsOf,
  ReplicaError,
  type AnyReplica,
  type ReplicaOf,
} from '../define/index.js';

export interface Channel {
  readonly broadcaster: Broadcaster['Service'];
  readonly listen: (
    heard: (entities: ReadonlyArray<Entity<any>>) => void,
  ) => () => void;
  readonly close: () => void;
}

export type Lock = <A, E, R>(
  name: string,
  effect: Effect.Effect<A, E, R>,
  waiting: Effect.Effect<void>,
) => Effect.Effect<A, E, R>;

export interface Adapter {
  readonly name: string;
  readonly table: (
    database: string,
    table: StdTable,
    signal: AbortSignal,
  ) => Layer.Layer<StdTableService<string>>;
  readonly channel: (database: string) => Channel;
  readonly lock: Lock;
  readonly databases: Effect.Effect<ReadonlyArray<string>, unknown>;
  readonly destroy: (database: string) => Effect.Effect<void, unknown>;
  readonly removals: {
    readonly tell: (database: string) => void;
    readonly listen: (heard: (database: string) => void) => void;
  };
}

export interface Opened {
  readonly database: string;
  readonly table: Layer.Layer<StdTableService<string>>;
  readonly channel: Channel;
  readonly lock: Lock;
  readonly onRemoved: (removed: () => void) => void;
  readonly close: () => void;
}

type KeyArgs<K> = [K] extends [void] ? [] : [key: K];

type KeyOf<S> = S extends ReplicaOf<string, infer K, any, any> ? K : never;

export type Kept<S extends AnyReplica> = [KeyOf<S>] extends [void]
  ? readonly [replica: S]
  : readonly [replica: S, keys: ReadonlyArray<KeyOf<S>>];

export interface StoreShape {
  readonly name: string;
  readonly open: (instance: string, table: StdTable) => Opened;
  readonly list: Effect.Effect<
    ReadonlyArray<{ readonly replica: string; readonly key: string }>,
    ReplicaError
  >;
  readonly remove: <K>(
    replica: ReplicaOf<string, K, any, any>,
    ...key: KeyArgs<K>
  ) => Effect.Effect<void, ReplicaError>;
  readonly prune: <const S extends ReadonlyArray<AnyReplica>>(keep: {
    readonly [I in keyof S]: Kept<S[I]>;
  }) => Effect.Effect<ReadonlyArray<string>, ReplicaError>;
}

/** Where Instances are kept on this device: `IdbStore.make()` or `MemoryStore.make()`. */
export class Store extends Context.Service<Store, StoreShape>()(
  '@kestack/std-toolkit/replica/Store',
) {}

const failed = (what: string) => (cause: unknown) =>
  new ReplicaError({ message: `The Store failed to ${what}`, cause });

interface Opener {
  readonly removed: Array<() => void>;
  readonly closed: Deferred.Deferred<void>;
}

export const makeStore = (adapter: Adapter): Layer.Layer<Store> => {
  const prefix = `${adapter.name}/`;
  const databaseOf = (instance: string) => `${prefix}${instance}`;
  const openers = new Map<string, Set<Opener>>();

  const tellOpeners = (database: string) => {
    for (const opener of openers.get(database) ?? [])
      for (const removed of opener.removed.splice(0)) removed();
  };
  adapter.removals.listen(tellOpeners);

  const open = (instance: string, table: StdTable): Opened => {
    const database = databaseOf(instance);
    const opener: Opener = {
      removed: [],
      closed: Deferred.makeUnsafe<void>(),
    };
    const here = openers.get(database) ?? new Set();
    openers.set(database, here.add(opener));
    const channel = adapter.channel(database);
    const ending = new AbortController();
    return {
      database,
      table: adapter.table(database, table, ending.signal),
      channel,
      lock: (name, effect, waiting) =>
        adapter.lock(`${database}/${name}`, effect, waiting),
      onRemoved: (removed) => {
        opener.removed.push(removed);
      },
      close: () => {
        channel.close();
        ending.abort();
        openers.get(database)?.delete(opener);
        Deferred.doneUnsafe(opener.closed, Exit.void);
      },
    };
  };

  const destroy = (database: string) =>
    Effect.gen(function* () {
      const here = [...(openers.get(database) ?? [])];
      adapter.removals.tell(database);
      tellOpeners(database);
      yield* Effect.forEach(here, (opener) => Deferred.await(opener.closed), {
        discard: true,
      });
      yield* adapter
        .destroy(database)
        .pipe(Effect.mapError(failed(`delete ${database}`)));
    });

  const kept = adapter.databases.pipe(
    Effect.map((databases) =>
      databases.flatMap((database) =>
        database.startsWith(prefix) ? [database.slice(prefix.length)] : [],
      ),
    ),
    Effect.mapError(failed('list what it keeps')),
  );

  const prune: StoreShape['prune'] = (keep) =>
    Effect.gen(function* () {
      const keeping = new Set(
        (
          keep as ReadonlyArray<readonly [AnyReplica, ReadonlyArray<unknown>?]>
        ).flatMap(([replica, keys]) =>
          keys === undefined
            ? [replica.instanceName(undefined)]
            : keys.map((key) => replica.instanceName(key)),
        ),
      );
      const names = new Set(yield* kept);
      for (const [database, here] of openers)
        if (here.size > 0 && database.startsWith(prefix))
          names.add(database.slice(prefix.length));
      const exits = yield* Effect.forEach(
        [...names].filter((name) => !keeping.has(name)),
        (name) => Effect.exit(Effect.as(destroy(databaseOf(name)), name)),
      );
      const failure = exits.find(Exit.isFailure);
      if (failure !== undefined) return yield* Effect.failCause(failure.cause);
      return exits.flatMap((exit) =>
        Exit.isSuccess(exit) ? [exit.value] : [],
      );
    });

  return Layer.succeed(Store, {
    name: adapter.name,
    open,
    list: Effect.map(kept, (names) => names.map(partsOf)),
    remove: (replica, ...key) =>
      destroy(
        databaseOf(
          replica.instanceName(
            key[0] as Parameters<typeof replica.instanceName>[0],
          ),
        ),
      ),
    prune,
  });
};
