import { Schema } from 'effect';
import type { Scope, Effect } from 'effect';
import { Command } from '../../../core/index.ts';
import type { DataWritten } from '../../../core/index.ts';
import { QueryCache } from './cache.ts';

export type Codec<T> = Schema.Codec<T, unknown, never, never>;

export const QueryDefect = Schema.TaggedStruct('QueryDefect', {
  message: Schema.String,
});
export type QueryDefect = typeof QueryDefect.Type;

/**
 * What the Query cache holds for one key, as a reader is set it: TanStack
 * Query's `status` and `fetchStatus` in one union.
 *
 * `Pending` is a `data` entry's `initial`, and what a read sets after
 * `QueryCache.clear()`; a new key with nothing kept never sets it. A
 * `Failure`'s error is the Query's own, or `D`, what a defect in its `run` came
 * to: a `QueryDefect`, or `never` for a Query whose `run` turns every defect
 * into its own error, as a page's does.
 */
export type QueryResult<A, E = never, D = QueryDefect> =
  | { readonly _tag: 'Pending' }
  | {
      readonly _tag: 'Success';
      readonly value: A;
      /** Loading again behind it. */
      readonly fetching: boolean;
      /** The Query's placeholder, not an answer. */
      readonly placeholder: boolean;
      readonly stale: boolean;
      /** When it arrived, in milliseconds since the epoch; 0 for a placeholder. */
      readonly at: number;
    }
  | {
      readonly _tag: 'Failure';
      readonly error: E | D;
      /** The last answer, if any. */
      readonly value: A | null;
      /** Trying again. */
      readonly fetching: boolean;
      /** How many tries in a row failed, defects counted. */
      readonly failures: number;
    };

/**
 * The Schema of a Query's results, from its success and error Schemas, so a
 * result can be kept in a Snapshot.
 *
 * A `Failure`'s error is the Query's own or a `QueryDefect`; with `{ defects:
 * false }`, its own alone.
 */
function schema<A, E = never>(
  success: Codec<A>,
  error?: Codec<E>,
): Codec<QueryResult<A, E>>;
function schema<A, E>(
  success: Codec<A>,
  error: Codec<E>,
  options: { readonly defects: false },
): Codec<QueryResult<A, E, never>>;
function schema(
  success: Codec<unknown>,
  error?: Codec<unknown>,
  options?: { readonly defects: false },
): Codec<unknown> {
  const failed: Schema.Top =
    options?.defects === false
      ? (error ?? Schema.Never)
      : error
        ? Schema.Union([error, QueryDefect])
        : QueryDefect;
  return Schema.TaggedUnion({
    Pending: {},
    Success: {
      value: success,
      fetching: Schema.Boolean,
      placeholder: Schema.Boolean,
      stale: Schema.Boolean,
      at: Schema.Number,
    },
    Failure: {
      error: failed,
      value: Schema.NullOr(success),
      fetching: Schema.Boolean,
      failures: Schema.Number,
    },
  }) as unknown as Codec<unknown>;
}

/** A Query's answer as one union: `schema(success, error)` builds its Schema. */
export const QueryResult = { schema };

/**
 * A Query's entry in a Shape's `data`, as core's `define` takes one: the Schema
 * of its results, and `initial`, `Pending`, or the placeholder's `Success` when
 * the placeholder needs no args.
 *
 * An Instance reads it as `DataEntry<QueryResult<A, E>, QueryResult<A, E>>`:
 * never `null`.
 */
export interface QueryData<A, E> extends DataWritten {
  readonly schema: Codec<QueryResult<A, E>>;
  readonly initial: QueryResult<A, E>;
}

/**
 * A Query's entry in a Build's `data`, as core's `build` takes one: `args`,
 * worked out from what the Instance holds, and `read`, which follows the key in
 * the Query cache.
 *
 * Its `args` stay typed in `read`, where a hand-written one is `any`.
 */
export interface QueryRead<Held, Args, A, E, R> {
  readonly args: (held: Held) => Args;
  readonly read: (given: {
    readonly args: Args;
    readonly set: (value: QueryResult<A, E>) => Effect.Effect<void>;
  }) => Effect.Effect<never, never, Scope.Scope | QueryCache | R>;
}

/** What `Query.make` takes, besides the Query's name. */
export interface QueryOptions<Args, A, E, R> {
  /** The Schema of its args: its encoded side keys the cache. */
  readonly args: Codec<Args>;
  readonly success: Codec<A>;
  /** The Schema of its typed failure: without one, it never fails. */
  readonly error?: Codec<E>;
  /** The Effect that answers it. */
  readonly run: (args: Args) => Effect.Effect<A, E, R>;
  /**
   * What a key with no answer shows meanwhile.
   *
   * Given with no parameter, it is the `initial` of every `data` entry that
   * reads the Query.
   */
  readonly placeholder?: (args: Args) => A;
  /** How long an answer is fresh, in milliseconds: the cache's, 0 unless it says. */
  readonly staleTime?: number;
  /** How long a key no one reads is kept, in milliseconds: the cache's, 5 minutes unless it says. */
  readonly gcTime?: number;
  /** The tags a key answers to, for `QueryCache.reload` and a Mutation's `invalidates`. */
  readonly tags?: (args: Args) => ReadonlyArray<string>;
}

/** A change to one key's answer, which a Mutation lays over it while it runs. */
export interface QueryPatch {
  readonly query: AnyQuery;
  readonly args: unknown;
  readonly fn: (value: any) => any;
}

/** One named, cached read, as `Query.make` gives it. */
export interface Query<Args, A, E = never, R = never> {
  readonly name: string;
  readonly args: Codec<Args>;
  readonly success: Codec<A>;
  readonly error: Codec<E> | undefined;
  readonly run: (args: Args) => Effect.Effect<A, E, R>;
  readonly placeholder: ((args: Args) => A) | undefined;
  readonly staleTime: number | undefined;
  readonly gcTime: number | undefined;
  readonly tags: ((args: Args) => ReadonlyArray<string>) | undefined;
  /** The `data` entry a Shape names: `data: { weather: GetWeather.result }`. */
  readonly result: QueryData<A, E>;
  /** The `data` entry a Build follows it with, its args worked out from what the Instance holds. */
  readonly follow: <Held>(
    args: (held: Held) => Args,
  ) => QueryRead<Held, Args, A, E, R>;
  /** A Command: fetches the key again, fresh or not. */
  readonly reload: (args: Args) => Command<void, QueryCache | R>;
  /** A Command: fetches the key if it has no answer or a stale one. */
  readonly prefetch: (args: Args) => Command<void, QueryCache | R>;
  /** A Command: sets the key's answer, as if it had just arrived. */
  readonly set: (args: Args, value: A) => Command<void, QueryCache>;
  /** A patch for a Mutation's `optimistic`: not a Command, as its function is not data. */
  readonly patch: (args: Args, fn: (value: A) => A) => QueryPatch;
  /** As an Effect: fetches the key again, and waits for the answer. */
  readonly reloadEffect: (
    args: Args,
  ) => Effect.Effect<void, never, QueryCache | R>;
  /** As an Effect: fetches the key if it has no answer or a stale one, and waits for it. */
  readonly prefetchEffect: (
    args: Args,
  ) => Effect.Effect<void, never, QueryCache | R>;
  /** As an Effect: sets the key's answer. */
  readonly setEffect: (
    args: Args,
    value: A,
  ) => Effect.Effect<void, never, QueryCache>;
  /** As an Effect: changes the key's answer, if it has one. */
  readonly patchEffect: (
    args: Args,
    fn: (value: A) => A,
  ) => Effect.Effect<void, never, QueryCache>;
}

/** Any Query. */
export type AnyQuery = Query<any, any, any, any>;

type Make = {
  <Args, A, E, R = never>(
    name: string,
    options: QueryOptions<Args, A, E, R> & { readonly error: Codec<E> },
  ): Query<Args, A, E, R>;
  <Args, A, R = never>(
    name: string,
    options: QueryOptions<Args, A, never, R> & { readonly error?: never },
  ): Query<Args, A, never, R>;
};

const makeQuery = <Args, A, E, R>(
  name: string,
  options: QueryOptions<Args, A, E, R>,
): Query<Args, A, E, R> => {
  const schema = QueryResult.schema(options.success, options.error);
  const placeholder = options.placeholder;
  const initial: QueryResult<A, E> =
    placeholder && placeholder.length === 0
      ? {
          _tag: 'Success',
          value: (placeholder as () => A)(),
          fetching: true,
          placeholder: true,
          stale: true,
          at: 0,
        }
      : { _tag: 'Pending' };
  const reloadEffect = (args: Args) =>
    QueryCache.use((cache) => cache.reload(query, args));
  const prefetchEffect = (args: Args) =>
    QueryCache.use((cache) => cache.prefetch(query, args));
  const setEffect = (args: Args, value: A) =>
    QueryCache.use((cache) => cache.set(query, args, value));
  const reload = Command.make(`reload ${name}`, {
    args: options.args,
    run: reloadEffect,
  });
  const prefetch = Command.make(`prefetch ${name}`, {
    args: options.args,
    run: prefetchEffect,
  });
  const set = Command.make(`set ${name}`, {
    args: Schema.Struct({ args: options.args, value: options.success }),
    run: ({ args, value }) => setEffect(args as Args, value as A),
  });
  const query: Query<Args, A, E, R> = {
    name,
    args: options.args,
    success: options.success,
    error: options.error,
    run: options.run,
    placeholder,
    staleTime: options.staleTime,
    gcTime: options.gcTime,
    tags: options.tags,
    result: { schema, initial },
    follow: (args) => ({
      args,
      read: ({ args, set }) => QueryCache.follow(query, args, set),
    }),
    reload,
    prefetch,
    set: (args, value) => set({ args, value }),
    patch: (args, fn) => ({ query, args, fn }),
    reloadEffect,
    prefetchEffect,
    setEffect,
    patchEffect: (args, fn) =>
      QueryCache.use((cache) => cache.patch(query, args, fn)),
  };
  return query;
};

const make: Make = makeQuery as Make;

/**
 * One named, cached read.
 *
 * `make` takes its name, the Schemas of its args, its success and its error,
 * the Effect that answers it, and how long an answer is fresh and kept.
 */
export const Query = { make };
