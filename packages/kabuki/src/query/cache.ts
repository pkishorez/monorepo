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
import { Command } from '../core/actor/index.ts';
import type { AnyQuery, Query, QueryPatch } from './query.ts';
import { QueryDefect } from './result.ts';
import type { QueryResult } from './result.ts';
import type { QueryStore, StoredAnswer } from './store.ts';

/*
 * The Query cache: one entry per Query and key, the Query's name and the
 * canonical JSON of its encoded args, kept in the browser outside the
 * Snapshot.
 *
 * 1. Share     every reader of a key shares its entry and one fetch at a
 *              time. A reload starts a new fetch in place of the one on its
 *              way, whose answer, asked earlier, never lands.
 * 2. Freshen   a copy younger than its `staleTime` is shown and not fetched;
 *              an older one is shown `stale` and fetched behind it. A key
 *              turns `stale` on its own when its time is up.
 * 3. Forget    a key no one reads is dropped `gcTime` after its last reader
 *              goes, and the least recently used past `maxEntries`, never
 *              one being read, fetched, seeded or not read yet; with
 *              `maxEntries` 0, as its last reader goes.
 * 4. Patch     a Mutation lays its patches over the keys it names, each run
 *              its own layer, and lifts them: at once on a failure, as the
 *              reload lands for a key its tags name, and into the value for
 *              any other key once it succeeds.
 * 5. Keep      a Query with `persist` writes each answer, encoded, to the
 *              store, and a key first read takes its kept answer.
 *
 * A fetch runs in the cache's own Scope, with the Capabilities of whoever
 * asked for it last: a reader leaving never stops it, and a reload by tag,
 * which knows no Query's Capabilities, runs with its reader's.
 */

type AnyResult = QueryResult<unknown, unknown>;

/**
 * What a reader is handed on every change; `blank` after a `clear`, the one
 * time a read sets `Pending`.
 */
type Reader = (result: AnyResult, blank?: boolean) => void;

/** One key: its last answer, its last failure, and who is reading it. */
interface Entry {
  readonly key: string;
  readonly query: AnyQuery;
  readonly args: unknown;
  readonly tags: ReadonlyArray<string>;
  /** The last answer and when it arrived. */
  value: { readonly value: unknown; readonly at: number } | null;
  /** The last fetch's failure, until an answer replaces it. */
  error: { readonly error: unknown } | null;
  failures: number;
  /** When the last fetch landed, answer or failure, in milliseconds; 0 if none has. */
  landed: number;
  /**
   * Filled from a page a server drew, and not fetched since: fresh, answer
   * or failure, for the reads that start as the page hydrates, the first
   * one and any within its `dedupe` after it. A read that starts later, a
   * fetch, a `set` or a `clear` ends it.
   */
  seeded: boolean;
  /**
   * Not read since it was made: a prefetch's answer the page it is for has
   * not read yet. Never evicted for the count, only after its `gcTime`.
   */
  unread: boolean;
  /** Marked old by a reload with no one reading it. */
  stale: boolean;
  /** The fetch on its way, and what waits for its answer. */
  fetch: {
    readonly token: object;
    readonly done: Deferred.Deferred<void>;
    fiber?: Fiber.Fiber<unknown, unknown>;
  } | null;
  /** Who reads it, each with the Capabilities it reads with. */
  readonly readers: Map<Reader, Context.Context<never>>;
  /** The Mutations' patches over the value, oldest first. */
  patches: Array<{ readonly id: number; readonly fn: (value: any) => any }>;
  /** Patches to lift when the fetch on its way lands. */
  readonly liftOnLand: Set<number>;
  /** The Capabilities of the last to ask for a fetch, to fetch again with. */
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

/** What a Mutation run asks of the cache. */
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
   * once, when it holds a copy or a placeholder, and each change after;
   * fetches it if it has no answer, a stale one, or a failure. Sets
   * `Pending` only after a `clear`, and never ends. With `dedupe`, a fetch that landed less than
   * that many milliseconds before is not asked again as the read starts,
   * stale or failed: what a reader that comes right after a prefetch, as a
   * page after the move that loaded it, shows as it is.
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
   * milliseconds since the epoch, or a failure, unless the key holds an
   * answer already: what a browser fills the cache with before the first
   * read starts. The reads that start first take it as it is, fresh or
   * stale, answer or failure, so hydrating fetches nothing: the first, and
   * any that starts within its `dedupe` after it. From then on it is any
   * answer, fresh for its `staleTime` from `at`.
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

/** JSON with every object's keys sorted, so equal args give one key. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, each: unknown) =>
    each && typeof each === 'object' && !Array.isArray(each)
      ? Object.fromEntries(
          Object.entries(each).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : each,
  );

/** A key's name in the cache: its Query's name and its encoded args. */
export const keyOf = (query: AnyQuery, args: unknown) =>
  `${query.name}:${canonical(Schema.encodeUnknownSync(query.args)(args))}`;

const build = (options: QueryCacheOptions | undefined) =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const store = options?.store;
    const maxEntries = options?.maxEntries ?? 50;
    const entries = new Map<string, Entry>();
    const tagged = new Map<string, Set<Entry>>();
    /** Answers the store kept, encoded, until their key is first read. */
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

    /** What a reader of the entry is shown, its patches laid over it. */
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

    // 2. Freshen: tell the readers when the answer turns stale.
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

    /** What a server drew is no longer fresh as it is: its readers learn whether it is stale. */
    const unseed = (entry: Entry) =>
      Effect.gen(function* () {
        entry.seeded = false;
        yield* notify(entry);
        yield* timeStale(entry);
      });

    // 3. Forget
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
    /** Drops the key `gcTime` after its last reader went, unless one came back. */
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
    /**
     * Drops the least recently used past `maxEntries`, never one being read,
     * being fetched, seeded or not read yet, nor the one just used.
     */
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
    /**
     * The last reader left: with `maxEntries` 0 the key goes at once, as
     * nothing no one reads is kept; else it is dropped after its `gcTime`,
     * or sooner for the count.
     */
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

    /** The key's entry, made if new, and now the most recently used. */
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
        // 5. Keep: a kept answer the Schema no longer reads is dropped.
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

    /** Settles the entry with how its fetch ended, unless a later fetch took its place. */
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
          // A defect: reported, and a Failure like any other, so no reader
          // waits on it, the last answer kept.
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

    // 1. Share
    /**
     * The entry's fetch: the one on its way, unless `again`, which starts
     * one in its place. Gives what waits for its answer.
     */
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
        // What a server drew is fresh as the page hydrates, not for a prefetch after.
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

    /** The keys the tags name. */
    const named = (tags: ReadonlyArray<string>) =>
      new Set(tags.flatMap((tag) => [...(tagged.get(tag) ?? [])]));

    /**
     * Fetches again each entry being read, lifting patch `id` when its answer
     * lands; marks the rest stale, their patch lifted now. Gives what waits
     * for the answers.
     */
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

    /**
     * Drops every answer, the store's too, and fetches again the keys being
     * read. `blank`, their readers are set `Pending` meanwhile; else they
     * keep what they show until the new answer lands.
     */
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

    // 4. Patch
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
        /** Set by a `clear`: the next `Pending` is set, not skipped. */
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
              // Fetch again with the Capabilities of a reader still there.
              const still = [...entry.readers.values()].at(-1);
              if (still) entry.context = still;
              return left(entry);
            }),
        );
        const now = yield* Clock.currentTimeMillis;
        const dedupe = options?.dedupe ?? 0;
        // What a server drew is fresh for the first read, and any that
        // starts within its dedupe after it; a later read ends that.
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
            // Never `Pending`, but once after a clear: what was shown is gone.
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

    /** A key not in the cache, to work out what a reader would be shown. */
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
 * every reader, kept outside the Snapshot. Provided once, in the browser:
 * `QueryCache.layer({ staleTime, gcTime, maxEntries, store })`.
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
