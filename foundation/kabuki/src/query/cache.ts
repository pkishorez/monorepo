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
import { Command } from '../core/index.ts';
import type { AnyQuery, Query, QueryPatch } from './query.ts';
import { QueryDefect } from './result.ts';
import type { QueryResult } from './result.ts';
import type { QueryStore, StoredAnswer } from './store.ts';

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

/** What `QueryCache.layer` takes. */
export interface QueryCacheOptions {
  /** How long an answer stays fresh, in milliseconds, unless its Query says: 0. */
  readonly staleTime?: number;
  /** How long a key no one reads is kept, in milliseconds, unless its Query says: 5 minutes. */
  readonly gcTime?: number;
  /** How many keys are kept at most, the least recently used dropped first: 50. */
  readonly maxEntries?: number;
  /** Where the answers of Queries with `persist` are kept. */
  readonly store?: QueryStore;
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
    const store = options?.store;
    const maxEntries = options?.maxEntries ?? 50;
    const entries = new Map<string, Entry>();
    const tagged = new Map<string, Set<Entry>>();
    const kept = new Map<string, StoredAnswer>(
      store ? (yield* store.load).map((answer) => [answer.key, answer]) : [],
    );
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
        const answer = query.persist ? kept.get(key) : undefined;
        if (answer)
          try {
            const value = Schema.decodeUnknownSync(query.success)(answer.value);
            entry.value = { value, at: answer.at };
          } catch {
            kept.delete(key);
          }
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

    const persist = (entry: Entry) =>
      Effect.suspend(() => {
        if (!store || !entry.query.persist || !entry.value) return Effect.void;
        const answer: StoredAnswer = {
          key: entry.key,
          value: Schema.encodeUnknownSync(entry.query.success)(
            entry.value.value,
          ),
          at: entry.value.at,
        };
        kept.set(entry.key, answer);
        return store.save(answer);
      });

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
          yield* persist(entry);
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
        yield* persist(entry);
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
        yield* persist(entry);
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
      kept.clear();
      if (store) yield* store.clear;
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
              yield* persist(entry);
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
 * maxEntries, store })`.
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
