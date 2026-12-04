import {
  createLiveQueryCollection,
  type Collection,
  type InitialQueryBuilder,
  type QueryBuilder,
  type QueryResult as RowOf,
} from '@tanstack/db';
import { QueryResult } from '@kestack/kabuki/query';
import { Effect, Queue, Schema } from 'effect';
import type { Scope } from 'effect';
import {
  ReplicaFailure,
  type IdsOf,
  type ReadOptions,
  type Uses,
} from '../../shared/define/index.js';
import { captureLoads, later, type Load } from '../shared/instance/index.js';
import { resultOf, type ReadResult } from './result.js';

/*
 * A Read: a TanStack DB live query, named and keyed by its args, read
 * through an Actor's `data` entry. Its Shape half, `result`, is the Schema
 * of a Kabuki QueryResult of its rows; its Build half, `follow`, sets each
 * change of that result.
 *
 * 1. Share   one live query per name, args and binding of its Replicas, as
 *            Kabuki's Query cache keeps one entry per key: every Actor
 *            reading it shares it, and it goes once no one has read it for
 *            its Replicas' GC Time. A Replica bound again opens anew, and
 *            so does the next reader once an Instance it read closed.
 * 2. Open    the scopes its query opens, the whole Collection or Windows of
 *            it, are named as it is made and preloaded, in one call.
 * 3. Answer  its rows in the query's order, with whether each scope it
 *            opened has synced, is fresh, or is failing, read from the
 *            scopes' cursor rows; a new answer for each change of either.
 *            An Instance it read closing answers a Failure with no rows.
 */

type Codec<T> = Schema.Codec<T, unknown, never, never>;

/** A Read's entry in a Shape's `data`: the Schema of its results, and `initial`, `Pending`. */
export interface ReadData<Row> {
  readonly schema: Codec<ReadResult<Row>>;
  readonly initial: ReadResult<Row>;
}

/** A Read's entry in a Build's `data`: `args` from what the Actor holds, and `read`, which follows the live query. */
export interface ReadFollow<Held, A, Row, R> {
  readonly args: (held: Held) => A;
  readonly read: (given: {
    readonly args: A;
    readonly set: (value: ReadResult<Row>) => Effect.Effect<void>;
  }) => Effect.Effect<never, never, Scope.Scope | R>;
}

/** A named live query over Replicas, as `Replica.read` gives it. */
export interface ReplicaRead<A, Row, U extends Uses> {
  readonly name: string;
  /** The `data` entry a Shape names: `data: { entries: WalletEntries.result }`. */
  readonly result: ReadData<Row>;
  /** The `data` entry a Build follows it with: `WalletEntries.follow(({ props }) => args)`. */
  readonly follow: <Held>(
    args: (held: Held) => A,
  ) => ReadFollow<Held, A, Row, IdsOf<U>>;
}

/** A number per binding, so a Replica bound again never meets the last binding's live queries. */
const bindings = new WeakMap<object, number>();
let bound = 0;
const bindingOf = (binding: object) => {
  let id = bindings.get(binding);
  if (id === undefined) bindings.set(binding, (id = ++bound));
  return id;
};

/** JSON with every object's fields in order: equal args, one key. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, field: unknown) =>
    field !== null && typeof field === 'object' && !Array.isArray(field)
      ? Object.fromEntries(
          Object.entries(field).sort(([left], [right]) =>
            left < right ? -1 : left > right ? 1 : 0,
          ),
        )
      : field,
  );

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

/** One live query, shared by every Actor reading the same name and args. */
interface Shared<Row> {
  readers: number;
  gc: ReturnType<typeof later>;
  current: ReadResult<Row> | null;
  /** Whether the next reader of its args may share it: not once an Instance it read closed. */
  live: boolean;
  readonly listen: (heard: (result: ReadResult<Row>) => void) => () => void;
  drop: () => void;
}

/** What `Replica.read` is: written out, so its type is named where it is used. */
export type MakeRead = <
  const U extends Uses,
  A,
  TQuery extends QueryBuilder<any>,
  Row = RowOf<TQuery>,
>(
  name: string,
  options: ReadOptions<U, A, TQuery, Row>,
) => ReplicaRead<A, Row, U>;

const make: MakeRead = <
  const U extends Uses,
  A,
  TQuery extends QueryBuilder<any>,
  Row = RowOf<TQuery>,
>(
  name: string,
  options: ReadOptions<U, A, TQuery, Row>,
): ReplicaRead<A, Row, U> => {
  const encodeArgs = Schema.encodeSync(options.args);
  const rowSchema = (options.row ?? Schema.Unknown) as Codec<Row>;
  const schema = QueryResult.schema(Schema.Array(rowSchema), ReplicaFailure, {
    defects: false,
  }) as Codec<ReadResult<Row>>;
  const gcTime = Math.max(0, ...options.uses.map(({ gcTime }) => gcTime));
  const shared = new Map<string, Shared<Row>>();

  // 2. Open, 3. Answer
  const open = (key: string, args: A): Shared<Row> => {
    const listeners = new Set<(result: ReadResult<Row>) => void>();
    const openedAt = Date.now();
    let ready = false;
    let failed: string | null = null;
    let closed: string | null = null;
    const entry: Shared<Row> = {
      readers: 0,
      gc: null,
      current: null,
      live: false,
      listen: (heard) => {
        listeners.add(heard);
        return () => void listeners.delete(heard);
      },
      drop: () => {},
    };
    const tell = (result: ReadResult<Row>) => {
      entry.current = result;
      for (const heard of listeners) heard(result);
    };
    let made: ReturnType<typeof captureLoads<ReturnType<typeof makeLive>>>;
    try {
      made = captureLoads(() => makeLive(args));
    } catch (cause) {
      // Such as a Replica its query reads but `uses` does not name. Never
      // shared, so the next reader tries again.
      tell({
        _tag: 'Failure',
        error: { _tag: 'ReplicaFailure', message: messageOf(cause) },
        value: null,
        fetching: false,
        failures: 1,
      });
      return entry;
    }
    const {
      made: { live, preloaded },
      loads,
    } = made;
    const answer = () => {
      if (!ready && closed === null) return;
      tell(
        resultOf({
          // A closed Instance's rows are gone with it.
          rows:
            closed === null
              ? ([...live.toArray] as unknown as ReadonlyArray<Row>)
              : [],
          scopes: scopesOf(loads),
          openedAt,
          failed,
          closed,
        }),
      );
    };
    const subscription = live.subscribeChanges(answer);
    const instances = [...new Set(loads.map(({ instance }) => instance))];
    const unlisten = instances.flatMap((instance) => [
      instance.listen(answer),
      // What it read is gone: the next reader opens anew.
      instance.onClose(() => {
        if (closed !== null) return;
        closed = `${instance.name} is closed`;
        entry.live = false;
        if (shared.get(key) === entry) shared.delete(key);
        answer();
      }),
    ]);
    entry.live = closed === null;
    entry.drop = () => {
      if (shared.get(key) === entry) shared.delete(key);
      subscription.unsubscribe();
      for (const stop of unlisten) stop();
      listeners.clear();
      void live.cleanup().catch(() => {});
    };
    preloaded.then(
      () => {
        ready = true;
        answer();
      },
      (cause: unknown) => {
        ready = true;
        failed = messageOf(cause);
        answer();
      },
    );
    return entry;
  };

  const makeLive = (args: A) => {
    const live = createLiveQueryCollection({
      query: options.query(args) as (
        q: InitialQueryBuilder,
      ) => QueryBuilder<any>,
      startSync: true,
      // The Read says when it goes, never TanStack DB.
      gcTime: 0,
    }) as unknown as Collection<object, string | number>;
    return { live, preloaded: live.preload() };
  };

  // 1. Share
  const acquire = (args: A, binding: ReadonlyArray<object>) => {
    const key = `${binding.map(bindingOf).join(',')} ${canonical(encodeArgs(args))}`;
    const found = shared.get(key) ?? open(key, args);
    if (found.live) shared.set(key, found);
    found.readers += 1;
    if (found.gc) clearTimeout(found.gc);
    found.gc = null;
    return found;
  };
  const release = (entry: Shared<Row>) => {
    entry.readers -= 1;
    if (entry.readers > 0) return;
    // A GC Time no timer can wait, such as Infinity, keeps it.
    entry.gc = later(gcTime, () => {
      if (entry.readers === 0) entry.drop();
    });
  };

  const read: ReadFollow<unknown, A, Row, IdsOf<U>>['read'] = ({ args, set }) =>
    Effect.gen(function* () {
      // Each Replica it reads must be bound: a clear failure, not a stray throw.
      const binding: Array<object> = [];
      for (const replica of options.uses) binding.push(yield* replica);
      const entry = yield* Effect.acquireRelease(
        Effect.sync(() => acquire(args, binding)),
        (entry) => Effect.sync(() => release(entry)),
      );
      const changes = yield* Queue.sliding<ReadResult<Row>>(1);
      yield* Effect.acquireRelease(
        Effect.sync(() =>
          entry.listen((result) => Queue.offerUnsafe(changes, result)),
        ),
        (stop) => Effect.sync(stop),
      );
      if (entry.current) Queue.offerUnsafe(changes, entry.current);
      return yield* Effect.forever(Effect.flatMap(Queue.take(changes), set));
    }) as Effect.Effect<never, never, Scope.Scope | IdsOf<U>>;

  return {
    name,
    result: { schema, initial: { _tag: 'Pending' } },
    follow: (args) => ({ args, read }),
  };
};

const scopesOf = (loads: ReadonlyArray<Load>) =>
  loads.flatMap(({ instance, id }) => {
    const state = instance.scope(id);
    return state ? [state] : [];
  });

/** A named live query over Replicas, read through an Actor's `data`. */
export const Read: { readonly make: MakeRead } = { make };
