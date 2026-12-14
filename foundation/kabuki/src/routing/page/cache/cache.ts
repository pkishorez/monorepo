import {
  Cause,
  Clock,
  Context,
  Deferred,
  Effect,
  Exit,
  Layer,
  Queue,
  Schema,
} from 'effect';
import type { Fiber, Scope } from 'effect';
import { Command } from '../../../core/index.ts';
import type { DataWritten } from '../../../core/index.ts';

type AnyResult = QueryResult<unknown, unknown>;

type Reader = (result: AnyResult, blank?: boolean) => void;

interface Entry {
  readonly key: string;
  readonly query: AnyQuery;
  readonly args: unknown;
  readonly tags: ReadonlyArray<string>;
  value: { readonly value: unknown; readonly at: number } | null;
  error: { readonly error: unknown } | null;
  failures: number;
  landed: number;
  seeded: boolean;
  unread: boolean;
  stale: boolean;
  fetch: {
    readonly token: object;
    readonly done: Deferred.Deferred<void>;
    fiber?: Fiber.Fiber<unknown, unknown>;
  } | null;
  readonly readers: Map<Reader, Context.Context<never>>;
  patches: Array<{ readonly id: number; readonly fn: (value: any) => any }>;
  readonly liftOnLand: Set<number>;
  context: Context.Context<never>;
  gc: Fiber.Fiber<unknown, unknown> | null;
  staleTimer: Fiber.Fiber<unknown, unknown> | null;
}

export interface QueryCacheOptions {
  readonly staleTime?: number;
  readonly gcTime?: number;
  readonly maxEntries?: number;
}

export interface Optimistic<A, E, R> {
  readonly patches: ReadonlyArray<QueryPatch>;
  readonly run: Effect.Effect<A, E, R>;
  /** The tags whose keys load again once it succeeds, from its answer. */
  readonly invalidates: (answer: A) => ReadonlyArray<string>;
}

/** The Query cache, as a Capability: what `QueryCache.layer` builds. */
export interface QueryCacheShape {
  /**
   * Reads a key for as long as the Scope lasts: sets what the cache holds at
   * once, when it holds a copy or a placeholder, and each change after; fetches
   * it if it has no answer, a stale one, or a failure.
   *
   * Sets `Pending` only after a `clear`, and never ends. With `dedupe`, a fetch
   * that landed less than that many milliseconds before is not asked again as
   * the read starts, stale or failed: what a reader that comes right after a
   * prefetch, as a page after the move that loaded it, shows as it is.
   */
  readonly follow: <Args, A, E, R>(
    query: Query<Args, A, E, R>,
    args: Args,
    set: (result: QueryResult<A, E>) => Effect.Effect<void>,
    options?: { readonly dedupe?: number },
  ) => Effect.Effect<never, never, Scope.Scope | R>;
  /** What a new reader of the key would be shown now, `Pending` if nothing. */
  readonly result: <Args, A, E, R>(
    query: Query<Args, A, E, R>,
    args: Args,
  ) => Effect.Effect<QueryResult<A, E>>;
  /** Fetches the key again, fresh or not, and waits for the answer. */
  readonly reload: <Args, A, E, R>(
    query: Query<Args, A, E, R>,
    args: Args,
  ) => Effect.Effect<void, never, R>;
  /** Fetches the key if it has no answer or a stale one, and waits for it. */
  readonly prefetch: <Args, A, E, R>(
    query: Query<Args, A, E, R>,
    args: Args,
  ) => Effect.Effect<void, never, R>;
  /** Sets the key's answer, as if it had just arrived. */
  readonly set: <Args, A, E, R>(
    query: Query<Args, A, E, R>,
    args: Args,
    value: A,
  ) => Effect.Effect<void>;
  /**
   * Keeps what a server drew a page with, an answer that arrived `at`, in
   * milliseconds since the epoch, or a failure, unless the key holds an answer
   * already: what a browser fills the cache with before the first read starts.
   *
   * The reads that start first take it as it is, fresh or stale, answer or
   * failure, so hydrating fetches nothing: the first, and any that starts
   * within its `dedupe` after it. From then on it is any answer, fresh for its
   * `staleTime` from `at`.
   */
  readonly seed: <Args, A, E, R>(
    query: Query<Args, A, E, R>,
    args: Args,
    seeded:
      | { readonly _tag: 'Success'; readonly value: A; readonly at: number }
      | { readonly _tag: 'Failure'; readonly error: E },
  ) => Effect.Effect<void>;
  /** Changes the key's answer, if it has one. */
  readonly patch: <Args, A, E, R>(
    query: Query<Args, A, E, R>,
    args: Args,
    fn: (value: A) => A,
  ) => Effect.Effect<void>;
  /** Fetches again every key the tags name that is being read, and waits; marks the rest stale. */
  readonly reloadTags: (tags: ReadonlyArray<string>) => Effect.Effect<void>;
  /**
   * Drops every answer, kept ones too, and fetches again the keys being
   * read, their readers set `Pending` meanwhile: what a sign-out asks, so
   * one person's answers never show for the next.
   */
  readonly clear: Effect.Effect<void>;
  /**
   * Drops every answer, as `clear` does, but the keys being read keep
   * showing what they had until their new answer lands: what a Router's
   * reload anew asks, the page held as it was up to its delay.
   */
  readonly forget: Effect.Effect<void>;
  /** Runs a Mutation: lays its patches, runs it, and reloads what it names. */
  readonly optimistic: <A, E, R>(
    mutation: Optimistic<A, E, R>,
  ) => Effect.Effect<A, E, R>;
}

const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, each: unknown) =>
    each && typeof each === 'object' && !Array.isArray(each)
      ? Object.fromEntries(
          Object.entries(each).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : each,
  );

export const keyOf = (query: AnyQuery, args: unknown) =>
  `${query.name}:${canonical(Schema.encodeUnknownSync(query.args)(args))}`;

const build = (options: QueryCacheOptions | undefined) =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const maxEntries = options?.maxEntries ?? 50;
    const entries = new Map<string, Entry>();
    const tagged = new Map<string, Set<Entry>>();
    let mutations = 0;

    const staleTimeOf = (entry: Entry) =>
      entry.query.staleTime ?? options?.staleTime ?? 0;
    const gcTimeOf = (entry: Entry) =>
      entry.query.gcTime ?? options?.gcTime ?? 5 * 60_000;
    const isStale = (entry: Entry, now: number) =>
      !entry.seeded &&
      (entry.stale ||
        entry.value === null ||
        now - entry.value.at >= staleTimeOf(entry));

    const resultOf = (entry: Entry, now: number): AnyResult => {
      const fetching = entry.fetch !== null;
      const show = (value: unknown) =>
        entry.patches.reduce((each, { fn }) => fn(each), value);
      if (entry.error)
        return {
          _tag: 'Failure',
          error: entry.error.error,
          value: entry.value ? show(entry.value.value) : null,
          fetching,
          failures: entry.failures,
        };
      if (entry.value)
        return {
          _tag: 'Success',
          value: show(entry.value.value),
          fetching,
          placeholder: false,
          stale: isStale(entry, now),
          at: entry.value.at,
        };
      if (entry.query.placeholder)
        return {
          _tag: 'Success',
          value: show(entry.query.placeholder(entry.args)),
          fetching,
          placeholder: true,
          stale: true,
          at: 0,
        };
      return { _tag: 'Pending' };
    };

    const notify = (entry: Entry) =>
      Effect.map(Clock.currentTimeMillis, (now) => {
        if (entry.readers.size === 0) return;
        const result = resultOf(entry, now);
        for (const reader of entry.readers.keys()) reader(result);
      });

    const interrupt = (fiber: Fiber.Fiber<unknown, unknown> | null) =>
      fiber?.interruptUnsafe();

    const timeStale = (entry: Entry) =>
      Effect.gen(function* () {
        interrupt(entry.staleTimer);
        entry.staleTimer = null;
        const now = yield* Clock.currentTimeMillis;
        if (!entry.value || isStale(entry, now)) return;
        const left = entry.value.at + staleTimeOf(entry) - now;
        if (!Number.isFinite(left)) return;
        entry.staleTimer = yield* Effect.forkIn(
          Effect.andThen(Effect.sleep(left), notify(entry)),
          scope,
        );
      });

    const unseed = (entry: Entry) =>
      Effect.gen(function* () {
        entry.seeded = false;
        yield* notify(entry);
        yield* timeStale(entry);
      });

    const drop = (entry: Entry) => {
      if (entries.get(entry.key) === entry) entries.delete(entry.key);
      for (const tag of entry.tags) {
        const keys = tagged.get(tag);
        keys?.delete(entry);
        if (keys?.size === 0) tagged.delete(tag);
      }
      interrupt(entry.gc);
      interrupt(entry.staleTimer);
      entry.gc = entry.staleTimer = null;
      if (entry.fetch) {
        interrupt(entry.fetch.fiber ?? null);
        Deferred.doneUnsafe(entry.fetch.done, Exit.void);
        entry.fetch = null;
      }
    };
    const idle = (entry: Entry) =>
      Effect.gen(function* () {
        if (entry.readers.size > 0 || entry.gc) return;
        const after = gcTimeOf(entry);
        if (!Number.isFinite(after)) return;
        entry.gc = yield* Effect.forkIn(
          Effect.andThen(
            Effect.sleep(after),
            Effect.sync(() => {
              entry.gc = null;
              if (entry.readers.size === 0) drop(entry);
            }),
          ),
          scope,
        );
      });
    const evict = (used?: Entry) => {
      for (const entry of entries.values()) {
        if (entries.size <= maxEntries) return;
        if (
          entry !== used &&
          entry.readers.size === 0 &&
          entry.fetch === null &&
          !entry.seeded &&
          !entry.unread
        )
          drop(entry);
      }
    };
    const left = (entry: Entry) =>
      Effect.suspend(() => {
        if (entry.readers.size > 0) return Effect.void;
        if (maxEntries === 0) {
          drop(entry);
          return Effect.void;
        }
        evict();
        return idle(entry);
      });

    const entryOf = (
      query: AnyQuery,
      args: unknown,
      context?: Context.Context<never>,
    ) => {
      const key = keyOf(query, args);
      let entry = entries.get(key);
      if (entry) entries.delete(key);
      else {
        entry = {
          key,
          query,
          args,
          tags: query.tags?.(args) ?? [],
          value: null,
          error: null,
          failures: 0,
          landed: 0,
          seeded: false,
          unread: true,
          stale: false,
          fetch: null,
          readers: new Map(),
          patches: [],
          liftOnLand: new Set(),
          context: context ?? Context.empty(),
          gc: null,
          staleTimer: null,
        };
        for (const tag of entry.tags) {
          const keys = tagged.get(tag) ?? new Set();
          keys.add(entry);
          tagged.set(tag, keys);
        }
      }
      entries.set(key, entry);
      if (context) entry.context = context;
      evict(entry);
      return entry;
    };

    const lift = (entry: Entry, id: number) => {
      entry.patches = entry.patches.filter((patch) => patch.id !== id);
      entry.liftOnLand.delete(id);
    };

    const land = (
      entry: Entry,
      token: object,
      exit: Exit.Exit<unknown, unknown>,
    ) =>
      Effect.gen(function* () {
        if (entry.fetch?.token !== token) return;
        const { done } = entry.fetch;
        entry.fetch = null;
        const now = yield* Clock.currentTimeMillis;
        entry.landed = now;
        entry.seeded = false;
        if (Exit.isSuccess(exit)) {
          entry.value = { value: exit.value, at: now };
          entry.error = null;
          entry.failures = 0;
          entry.stale = false;
        } else if (Cause.hasFails(exit.cause)) {
          entry.error = { error: Cause.squash(exit.cause) };
          entry.failures += 1;
        } else if (!Cause.hasInterruptsOnly(exit.cause)) {
          console.error(
            `[@kestack/kabuki] Query ${entry.query.name} failed\n${Cause.pretty(exit.cause)}`,
          );
          const defect = Cause.squash(exit.cause);
          entry.error = {
            error: QueryDefect.make({
              message:
                defect instanceof Error ? defect.message : String(defect),
            }),
          };
          entry.failures += 1;
        }
        for (const id of entry.liftOnLand) lift(entry, id);
        yield* notify(entry);
        yield* timeStale(entry);
        Deferred.doneUnsafe(done, Exit.void);
      });

    const fetch = (entry: Entry, again: boolean) =>
      Effect.gen(function* () {
        const going = entry.fetch;
        if (going && !again) return going.done;
        interrupt(going?.fiber ?? null);
        const token = {};
        const fetch: NonNullable<Entry['fetch']> = {
          token,
          done: going?.done ?? Deferred.makeUnsafe<void>(),
        };
        entry.fetch = fetch;
        if (!going) yield* notify(entry);
        fetch.fiber = yield* Effect.forkIn(
          (entry.query.run(entry.args) as Effect.Effect<unknown, unknown>).pipe(
            Effect.provideContext(entry.context),
            Effect.exit,
            Effect.flatMap((exit) => land(entry, token, exit)),
          ),
          scope,
        );
        return fetch.done;
      });

    const contextOf = Effect.context<never>();

    const reload: QueryCacheShape['reload'] = (query, args) =>
      Effect.gen(function* () {
        const entry = entryOf(query, args, yield* contextOf);
        const done = yield* fetch(entry, true);
        yield* idle(entry);
        yield* Deferred.await(done);
      });

    const prefetch: QueryCacheShape['prefetch'] = (query, args) =>
      Effect.gen(function* () {
        const entry = entryOf(query, args, yield* contextOf);
        const now = yield* Clock.currentTimeMillis;
        yield* idle(entry);
        if (entry.seeded && entry.landed > 0) yield* unseed(entry);
        if (!isStale(entry, now) && !entry.error) return;
        yield* Deferred.await(yield* fetch(entry, false));
      });

    const set: QueryCacheShape['set'] = (query, args, value) =>
      Effect.gen(function* () {
        const entry = entryOf(query, args);
        entry.value = { value, at: yield* Clock.currentTimeMillis };
        entry.seeded = false;
        entry.error = null;
        entry.failures = 0;
        entry.stale = false;
        yield* notify(entry);
        yield* timeStale(entry);
        yield* idle(entry);
      });

    const seed: QueryCacheShape['seed'] = (query, args, seeded) =>
      Effect.gen(function* () {
        const entry = entryOf(query, args);
        if (!entry.value && !entry.error && !entry.fetch) {
          if (seeded._tag === 'Success') {
            entry.value = { value: seeded.value, at: seeded.at };
            entry.failures = 0;
          } else {
            entry.error = { error: seeded.error };
            entry.failures = 1;
          }
          entry.stale = false;
          entry.seeded = true;
          yield* notify(entry);
          yield* timeStale(entry);
        }
        yield* idle(entry);
      });

    const patch: QueryCacheShape['patch'] = (query, args, fn) =>
      Effect.gen(function* () {
        const entry = entries.get(keyOf(query, args));
        if (!entry?.value) return;
        entry.value = { ...entry.value, value: fn(entry.value.value as never) };
        yield* notify(entry);
      });

    const named = (tags: ReadonlyArray<string>) =>
      new Set(tags.flatMap((tag) => [...(tagged.get(tag) ?? [])]));

    const invalidate = (keys: Iterable<Entry>, id?: number) =>
      Effect.gen(function* () {
        const waits: Array<Deferred.Deferred<void>> = [];
        for (const entry of keys) {
          if (entry.readers.size > 0) {
            if (id !== undefined && entry.patches.some((p) => p.id === id))
              entry.liftOnLand.add(id);
            waits.push(yield* fetch(entry, true));
          } else {
            entry.stale = true;
            if (id !== undefined) lift(entry, id);
            yield* notify(entry);
          }
        }
        return waits;
      });

    const reloadTags: QueryCacheShape['reloadTags'] = (tags) =>
      Effect.flatMap(invalidate(named(tags)), (waits) =>
        Effect.forEach(waits, Deferred.await, { discard: true }),
      );

    const wipe = (blank: boolean) =>
      Effect.gen(function* () {
        const read = yield* reset;
        const now = yield* Clock.currentTimeMillis;
        if (blank)
          for (const entry of read) {
            const result = resultOf(entry, now);
            for (const reader of entry.readers.keys()) reader(result, true);
          }
        for (const entry of read) yield* fetch(entry, true);
      });

    const reset = Effect.gen(function* () {
      const read: Array<Entry> = [];
      for (const entry of entries.values()) {
        if (entry.readers.size === 0) {
          drop(entry);
          continue;
        }
        if (entry.fetch) {
          interrupt(entry.fetch.fiber ?? null);
          Deferred.doneUnsafe(entry.fetch.done, Exit.void);
          entry.fetch = null;
        }
        interrupt(entry.staleTimer);
        entry.staleTimer = null;
        entry.value = entry.error = null;
        entry.landed = 0;
        entry.seeded = false;
        entry.failures = 0;
        entry.stale = false;
        entry.patches = [];
        entry.liftOnLand.clear();
        read.push(entry);
      }
      return read;
    });

    const clear: QueryCacheShape['clear'] = wipe(true);
    const forget: QueryCacheShape['forget'] = wipe(false);

    const optimistic: QueryCacheShape['optimistic'] = ({
      patches,
      run,
      invalidates,
    }) => {
      const id = (mutations += 1);
      const lay = Effect.gen(function* () {
        const laid = new Set<Entry>();
        for (const { query, args, fn } of patches) {
          const entry = entries.get(keyOf(query, args));
          if (!entry) continue;
          entry.patches.push({ id, fn });
          laid.add(entry);
        }
        for (const entry of laid) yield* notify(entry);
        return laid;
      });
      return Effect.acquireUseRelease(
        lay,
        () => run,
        (laid, exit) =>
          Effect.gen(function* () {
            if (!Exit.isSuccess(exit)) {
              for (const entry of laid) {
                lift(entry, id);
                yield* notify(entry);
              }
              return;
            }
            const reloaded = named(invalidates(exit.value));
            yield* invalidate(reloaded, id);
            for (const entry of laid) {
              if (reloaded.has(entry)) continue;
              const mine = entry.patches.filter((each) => each.id === id);
              if (entry.value)
                entry.value = {
                  ...entry.value,
                  value: mine.reduce(
                    (each, { fn }) => fn(each),
                    entry.value.value,
                  ),
                };
              lift(entry, id);
              yield* notify(entry);
            }
          }),
      );
    };

    const follow: QueryCacheShape['follow'] = (query, args, set, options) =>
      Effect.gen(function* () {
        const context = yield* contextOf;
        const changes = yield* Queue.sliding<AnyResult>(1);
        let blanked = false;
        const reader: Reader = (result, blank) => {
          if (blank) blanked = true;
          Queue.offerUnsafe(changes, result);
        };
        const entry = yield* Effect.acquireRelease(
          Effect.sync(() => {
            const entry = entryOf(query, args, context);
            entry.readers.set(reader, context);
            entry.unread = false;
            interrupt(entry.gc);
            entry.gc = null;
            return entry;
          }),
          (entry) =>
            Effect.suspend(() => {
              entry.readers.delete(reader);
              const still = [...entry.readers.values()].at(-1);
              if (still) entry.context = still;
              return left(entry);
            }),
        );
        const now = yield* Clock.currentTimeMillis;
        const dedupe = options?.dedupe ?? 0;
        if (entry.seeded) {
          if (entry.landed === 0) entry.landed = now;
          else if (now - entry.landed >= dedupe) yield* unseed(entry);
        }
        const just =
          entry.seeded || (entry.landed > 0 && now - entry.landed < dedupe);
        if ((isStale(entry, now) || entry.error) && !just)
          yield* fetch(entry, false);
        reader(resultOf(entry, now));
        return yield* Effect.forever(
          Effect.flatMap(Queue.take(changes), (result) => {
            if (result._tag === 'Pending' && !blanked) return Effect.void;
            blanked = false;
            return set(result as QueryResult<never, never>);
          }),
        );
      });

    const result: QueryCacheShape['result'] = (query, args) =>
      Effect.map(Clock.currentTimeMillis, (now) => {
        const entry = entries.get(keyOf(query, args));
        return (
          entry
            ? resultOf(entry, now)
            : query.placeholder
              ? resultOf(entryless(query, args), now)
              : { _tag: 'Pending' }
        ) as QueryResult<never, never>;
      });

    const entryless = (query: AnyQuery, args: unknown): Entry => ({
      key: '',
      query,
      args,
      tags: [],
      value: null,
      error: null,
      failures: 0,
      landed: 0,
      seeded: false,
      unread: true,
      stale: false,
      fetch: null,
      readers: new Map(),
      patches: [],
      liftOnLand: new Set(),
      context: Context.empty(),
      gc: null,
      staleTimer: null,
    });

    return QueryCache.of({
      follow,
      result,
      reload,
      prefetch,
      set,
      seed,
      patch,
      reloadTags,
      clear,
      forget,
      optimistic,
    });
  });

/**
 * The Query cache, as a Capability: one entry per Query and key, shared by
 * every reader, kept outside the Snapshot.
 *
 * Provided once, in the browser: `QueryCache.layer({ staleTime, gcTime,
 * maxEntries })`.
 */
export class QueryCache extends Context.Service<QueryCache, QueryCacheShape>()(
  '@kestack/kabuki/query/QueryCache',
) {
  /** The Query cache, living as long as the Layer. */
  static get layer() {
    return layer;
  }
  /** Reads a key for as long as the Scope lasts, setting each change: a `data` entry's `read`. */
  static get follow() {
    return follow;
  }
  /** A Command: fetches again every key the tags name. */
  static get reload() {
    return reloadCommand;
  }
  /** A Command: drops every answer, as a sign-out does. */
  static get clear() {
    return clearCommand;
  }
  /** As an Effect: fetches again every key the tags name, and waits for the ones being read. */
  static get reloadEffect() {
    return reloadEffect;
  }
  /** As an Effect: drops every answer, kept ones too. */
  static get clearEffect() {
    return clearEffect;
  }
}

const layer = (options?: QueryCacheOptions): Layer.Layer<QueryCache> =>
  Layer.effect(QueryCache, build(options));

const follow = <Args, A, E, R>(
  query: Query<Args, A, E, R>,
  args: Args,
  set: (result: QueryResult<A, E>) => Effect.Effect<void>,
  options?: { readonly dedupe?: number },
): Effect.Effect<never, never, Scope.Scope | QueryCache | R> =>
  QueryCache.use((cache) => cache.follow(query, args, set, options));

const reloadEffect = ({
  tags,
}: {
  readonly tags: ReadonlyArray<string>;
}): Effect.Effect<void, never, QueryCache> =>
  QueryCache.use((cache) => cache.reloadTags(tags));

const clearEffect: Effect.Effect<void, never, QueryCache> = QueryCache.use(
  (cache) => cache.clear,
);

const reloadCommand = Command.make('reload the Query cache', {
  args: Schema.Struct({ tags: Schema.Array(Schema.String) }),
  run: reloadEffect,
});

const clearCommand = Command.make('clear the Query cache', {
  run: () => clearEffect,
});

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
