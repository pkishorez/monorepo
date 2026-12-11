import { Schema } from 'effect';
import type { Scope, Effect } from 'effect';
import { Command } from '../core/actor/index.ts';
import type { DataWritten } from '../core/actor/index.ts';
import { QueryCache } from './cache.ts';
import { QueryResult } from './result.ts';
import type { Codec } from './result.ts';

/*
 * A Query: one named, cached read. It is what the Query cache keys its
 * entries by, and it gives an Actor's `data` entry both halves: its Shape's,
 * `result`, and its Build's, `follow`. It steers the cache with Commands,
 * each also an Effect, and with patches a Mutation lays.
 *
 * `patch` is the odd one out. Its function is not data, so it cannot be a
 * Command's args: `patch(args, fn)` gives a patch for a Mutation's
 * `optimistic`, and `patchEffect(args, fn)` changes the answer kept, from a
 * Worker, a Mutation or a Command of the app's own.
 */

/**
 * A Query's entry in a Shape's `data`, as core's `define` takes one: the
 * Schema of its results, and `initial`, `Pending`, or the placeholder's
 * `Success` when the placeholder needs no args. An Instance reads it as
 * `DataEntry<QueryResult<A, E>, QueryResult<A, E>>`: never `null`.
 */
export interface QueryData<A, E> extends DataWritten {
  readonly schema: Codec<QueryResult<A, E>>;
  readonly initial: QueryResult<A, E>;
}

/**
 * A Query's entry in a Build's `data`, as core's `build` takes one: `args`,
 * worked out from what the Instance holds, and `read`, which follows the key
 * in the Query cache. Its `args` stay typed in `read`, where a hand-written
 * one is `any`.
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
  /** What a key with no answer shows meanwhile. Given with no parameter, it is the `initial` of every `data` entry that reads the Query. */
  readonly placeholder?: (args: Args) => A;
  /** How long an answer is fresh, in milliseconds: the cache's, 0 unless it says. */
  readonly staleTime?: number;
  /** How long a key no one reads is kept, in milliseconds: the cache's, 5 minutes unless it says. */
  readonly gcTime?: number;
  /** The tags a key answers to, for `QueryCache.reload` and a Mutation's `invalidates`. */
  readonly tags?: (args: Args) => ReadonlyArray<string>;
  /** Write each answer to the cache's store, and read it back when the cache starts. */
  readonly persist?: boolean;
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
  readonly persist: boolean;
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

/** Makes a Query: without an error Schema, its `run` never fails and its `E` is `never`. */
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
    persist: options.persist ?? false,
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
 * One named, cached read. `make` takes its name, the Schemas of its args,
 * its success and its error, the Effect that answers it, and how long an
 * answer is fresh and kept.
 */
export const Query = { make };
