import { Context, Deferred, Effect, Exit, Layer } from 'effect';
import type { Broadcaster, Entity } from '../../../core/index.js';
import type { StdTable, StdTableService } from '../../../db/index.js';
import {
  partsOf,
  ReplicaError,
  type AnyReplica,
  type ReplicaOf,
} from '../define/index.js';

/*
 * The Store: where Instances are kept on this device, the only truth there.
 * It keeps one database per Instance, named `<store>/<replica>·<key>`, and
 * hides how tabs share them.
 *
 * 1. Open    an Instance's database: its StdTable, the Channel every write
 *            to it is heard on, here and in other tabs, and its locks, one
 *            per scope a Strategy fetches.
 * 2. Remove  an Instance: everyone who opened it, here and in other tabs,
 *            closes it first, then it is deleted.
 * 3. Prune   told the whole list of what it keeps, every other Instance it
 *            holds is removed, as in 2, so a Replica renamed or a Key gone
 *            goes without anyone naming it.
 *
 * An adapter says where the databases live and how tabs share them.
 */

/** Every Entity written to one database, heard where it was written and in every other tab. */
export interface Channel {
  /** What the StdTable broadcasts its writes through. */
  readonly broadcaster: Broadcaster['Service'];
  /** Hears every Entity written, as it is written; gives a function that stops hearing. */
  readonly listen: (
    heard: (entities: ReadonlyArray<Entity<any>>) => void,
  ) => () => void;
  readonly close: () => void;
}

/** Runs an Effect while holding a named lock; `waiting` runs first when another holds it. */
export type Lock = <A, E, R>(
  name: string,
  effect: Effect.Effect<A, E, R>,
  waiting: Effect.Effect<void>,
) => Effect.Effect<A, E, R>;

/** Where an adapter keeps databases, and how tabs share them. */
export interface Adapter {
  /** The Store's name: every database it keeps is named under it. */
  readonly name: string;
  readonly table: (
    database: string,
    table: StdTable<string, any, any, any>,
  ) => Layer.Layer<StdTableService<string>>;
  readonly channel: (database: string) => Channel;
  readonly lock: Lock;
  /** The name of every database kept, this Store's or not. */
  readonly databases: Effect.Effect<ReadonlyArray<string>, unknown>;
  readonly destroy: (database: string) => Effect.Effect<void, unknown>;
  /** Tells other tabs a database is being removed, and hears when one is. */
  readonly removals: {
    readonly tell: (database: string) => void;
    readonly listen: (heard: (database: string) => void) => void;
  };
}

/** One Instance's database, open. */
export interface Opened {
  readonly database: string;
  readonly table: Layer.Layer<StdTableService<string>>;
  readonly channel: Channel;
  /** Runs an Effect while holding the lock of one of its scopes: `<database>/<name>`. */
  readonly lock: Lock;
  /** Runs once when the Store removes this Instance, here or in another tab. */
  readonly onRemoved: (removed: () => void) => void;
  /** It is closed: a removal waiting on it goes on. */
  readonly close: () => void;
}

type KeyArgs<K> = [K] extends [void] ? [] : [key: K];

type KeyOf<S> = S extends ReplicaOf<string, infer K, any, any> ? K : never;

/** One Replica kept, and which of its Keys: none to give for a Replica without one. */
export type Kept<S extends AnyReplica> = [KeyOf<S>] extends [void]
  ? readonly [replica: S]
  : readonly [replica: S, keys: ReadonlyArray<KeyOf<S>>];

export interface StoreShape {
  readonly name: string;
  /** Opens an Instance's database, by the Instance's name: `pocket·acct-42`. */
  readonly open: (
    instance: string,
    table: StdTable<string, any, any, any>,
  ) => Opened;
  /** Every Instance kept, by its Replica's name and its Key as text. */
  readonly list: Effect.Effect<
    ReadonlyArray<{ readonly replica: string; readonly key: string }>,
    ReplicaError
  >;
  /** Closes the Instance of this Replica and Key, here and in other tabs, then deletes it. */
  readonly remove: <K>(
    replica: ReplicaOf<string, K, any, any>,
    ...key: KeyArgs<K>
  ) => Effect.Effect<void, ReplicaError>;
  /**
   * Keeps exactly these Instances and removes every other one, as `remove`
   * does; answers the names of those removed. `[]` removes everything.
   * One that cannot be removed does not keep the rest: every one is tried.
   */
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

/** Someone who opened a database here: told when it is removed, done once closed. */
interface Opener {
  readonly removed: Array<() => void>;
  readonly closed: Deferred.Deferred<void>;
}

/** A Store over an adapter. Made once, so every app given the Layer shares who opened what. */
export const makeStore = (adapter: Adapter): Layer.Layer<Store> => {
  const prefix = `${adapter.name}/`;
  const databaseOf = (instance: string) => `${prefix}${instance}`;
  const openers = new Map<string, Set<Opener>>();

  const tellOpeners = (database: string) => {
    for (const opener of openers.get(database) ?? [])
      for (const removed of opener.removed.splice(0)) removed();
  };
  adapter.removals.listen(tellOpeners);

  // 1. Open
  const open = (
    instance: string,
    table: StdTable<string, any, any, any>,
  ): Opened => {
    const database = databaseOf(instance);
    const opener: Opener = {
      removed: [],
      closed: Deferred.makeUnsafe<void>(),
    };
    const here = openers.get(database) ?? new Set();
    openers.set(database, here.add(opener));
    const channel = adapter.channel(database);
    return {
      database,
      table: adapter.table(database, table),
      channel,
      lock: (name, effect, waiting) =>
        adapter.lock(`${database}/${name}`, effect, waiting),
      onRemoved: (removed) => {
        opener.removed.push(removed);
      },
      close: () => {
        channel.close();
        openers.get(database)?.delete(opener);
        Deferred.doneUnsafe(opener.closed, Exit.void);
      },
    };
  };

  // 2. Remove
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

  // 3. Prune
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
      // One opened here and not yet written is held too.
      const names = new Set(yield* kept);
      for (const [database, here] of openers)
        if (here.size > 0 && database.startsWith(prefix))
          names.add(database.slice(prefix.length));
      // One that cannot go does not keep the rest: each is tried, and the
      // first failure is answered once all have been.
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
    // With no Key there is none to pass, and the name is the Replica's.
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
