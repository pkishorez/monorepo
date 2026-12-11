import {
  Clock,
  Context,
  Duration,
  Effect,
  Option,
  Result,
  Schedule,
  Schema,
  Stream,
} from 'effect';
import { ulid } from 'ulidx';
import { nextUlid, uTime } from '../../../../../core/index.js';
import {
  EntityESchema,
  ESchema,
  findOutdatedVersion,
  type AnyEntityESchema,
} from '../../../../../eschema/index.js';
import type { Strategy, Wire } from '../../../../shared/define/index.js';

/*
 * Sync: one scope of a Collection, all of it or one Window, kept fresh from
 * the Backend by its Strategy, while this tab has it open and its Gate is
 * open.
 *
 * 1. Lock     one tab fetches a scope at a time: it holds the scope's lock,
 *             and the others wait for it, told that another tab fetches.
 *             The Gate closing lets go of the lock, so a tab that still
 *             needs the scope takes over.
 * 2. Keep     each yield of the Strategy is one `transact`: a `putOp` per
 *             Entity, the newer `_u` winning, and the scope's cursor row.
 *             The first answer of a run writes the cursor even when it
 *             holds nothing, so the scope is no longer Never Synced. The
 *             cursor is this device's own: its `_u` is always newer than the
 *             one stored, though the clock went back. A write that lost a
 *             race with another writer is tried again.
 * 3. Fail     a failure writes its problem on the cursor row and tries
 *             again from the saved cursor, waiting longer each time. An
 *             Entity newer than this app knows is left out, the cursor does
 *             not pass it, and the scope stops until a reload.
 *
 * Every write is heard through the Store's Channel, so the Instance shows
 * it in this tab and in every other.
 */

const FIRST_RETRY = Duration.seconds(1);
const LAST_RETRY = Duration.seconds(30);

/** JSON the toolkit stores as it is: a Strategy's cursor. */
type Opaque = {} | null;

/**
 * One scope's cursor row: its id is the scope, as `strategy` for a whole
 * Collection or `walletId="7"` for one Window. `checkedAt` is when its
 * Strategy last answered, `null` until it first does.
 */
export const CursorRow = EntityESchema.make('ReplicaCursor', 'scope', {
  collection: Schema.String,
  /** The Strategy the cursor belongs to. */
  strategy: Schema.String,
  state: ESchema.fromType<Opaque>(),
  checkedAt: Schema.NullOr(Schema.Finite),
  /** What went wrong in the last try, until one succeeds. */
  problem: Schema.NullOr(Schema.String),
  /** How many tries in a row failed. */
  failures: Schema.Finite,
}).build();

export type Cursor = typeof CursorRow.Type;

/**
 * What the app does when a Strategy meets an Entity newer than it knows,
 * just before its scope stops until a reload: nothing, unless the app's
 * Layer gives it something quick, such as asking for its newest build.
 */
export const OnOutdated = Context.Reference<Effect.Effect<void>>(
  '@kestack/std-toolkit/replica/OnOutdated',
  { defaultValue: () => Effect.void },
);

/** A StdTable keyed entity, as sync writes it: Entities given as they are. */
interface Putting {
  readonly tx: {
    readonly put: (entity: Wire) => Effect.Effect<unknown, unknown, any>;
  };
}

interface Cursors extends Putting {
  readonly get: (key: {
    readonly collection: string;
    readonly scope: string;
  }) => Effect.Effect<
    {
      readonly value: Cursor;
      readonly meta: { readonly _u: string };
    } | null,
    unknown,
    any
  >;
}

const LOST_RACE_RETRIES = 3;

/** A transaction that failed because another writer moved one of its items first. */
const lostRace = (cause: unknown) =>
  (cause as { readonly reason?: { readonly _tag?: unknown } } | null)?.reason
    ?._tag === 'TransactFailed';

/**
 * Tries a write again when another writer, another tab or a Mutation, moved
 * one of its items first: each try reads them anew, and the newer `_u` wins.
 */
export const retryLostRace = <A, E, R>(write: Effect.Effect<A, E, R>) =>
  Effect.retry(write, { while: lostRace, times: LOST_RACE_RETRIES });

export interface ScopeSync<K, R> {
  readonly collection: string;
  /** The scope's id: `strategy`, or `walletId="7"` for one Window. */
  readonly scope: string;
  readonly strategy: Strategy<K, any, R>;
  readonly key: K;
  /** The Collection's ESchema, which reads what the Strategy yields. */
  readonly schema: AnyEntityESchema;
  readonly entity: Putting;
  readonly cursors: Cursors;
  readonly transact: (
    ops: ReadonlyArray<unknown>,
  ) => Effect.Effect<unknown, unknown, any>;
  /** Whether this Instance may fetch now. */
  readonly gate: Stream.Stream<boolean>;
  /** Runs an Effect holding this scope's lock; `waiting` runs when another tab holds it. */
  readonly lock: <A, E, Q>(
    effect: Effect.Effect<A, E, Q>,
    waiting: Effect.Effect<void>,
  ) => Effect.Effect<A, E, Q>;
  /** Told whether another tab holds the lock and fetches this scope. */
  readonly elsewhere: (fetching: boolean) => void;
}

/** The scope stopped on purpose: what it read is newer than this app. */
class Outdated {
  readonly _tag = 'Outdated';
}

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

// Each transaction takes 100 operations at most: the last holds the cursor.
const CHUNK = 99;

/**
 * A `_u` newer than `stored`: now, or, when the clock went back since it
 * was written, just after it.
 */
const newerThan = (stored: string | null) =>
  Effect.map(nextUlid, (now) => {
    if (stored === null || now > stored) return now;
    const at = uTime(stored);
    return at === null || at < 0 || at >= 2 ** 48 - 1 ? now : ulid(at + 1);
  });

/** A cursor row as an Entity in encoded form, newer than the one stored. */
const cursorEntity = (value: Cursor, stored: string | null) =>
  Effect.map(
    newerThan(stored),
    (u) =>
      Schema.encodeSync(CursorRow.entity)({
        value,
        meta: {
          _e: CursorRow.name,
          _v: CursorRow.latestVersion,
          _u: u,
          _d: false,
        },
      } as never) as Wire,
  );

/** Reads what a Strategy yielded: the Entities to keep, and whether one was newer than this app knows. */
const sortOut = (schema: AnyEntityESchema, entities: ReadonlyArray<Wire>) =>
  Effect.gen(function* () {
    const decode = Schema.decodeUnknownResult(schema.entity);
    const newest = new Map<string, Wire>();
    let outdated = false;
    for (const entity of entities) {
      const read = decode(entity);
      if (Result.isFailure(read)) {
        if (findOutdatedVersion(read.failure)) outdated = true;
        else
          yield* Effect.logWarning(
            `[@kestack/std-toolkit/replica] left out an Entity ${schema.name} cannot read`,
            read.failure.message,
          );
        continue;
      }
      const id = String(
        (read.success as { readonly value: Record<string, unknown> }).value[
          schema.idField
        ],
      );
      const seen = newest.get(id);
      if (!seen || entity.meta._u > seen.meta._u) newest.set(id, entity);
    }
    if (outdated)
      yield* Effect.logWarning(
        `[@kestack/std-toolkit/replica] left out an Entity newer than ${schema.name} knows: this scope stops until a reload`,
      );
    return { kept: [...newest.values()], outdated };
  });

export const syncScope = <K, R>(
  options: ScopeSync<K, R>,
): Effect.Effect<void, never, any> => {
  const { collection, scope, strategy, key } = options;
  const decodeState = Schema.decodeUnknownOption(strategy.state);
  const encodeState = Schema.encodeSync(strategy.state);
  let stopped = false;
  let failing = false;

  /** The `_u` of the cursor row last read or written: the next is newer. */
  let storedU: string | null = null;
  const saved = Effect.tap(options.cursors.get({ collection, scope }), (row) =>
    Effect.sync(() => {
      if (row !== null && (storedU === null || row.meta._u > storedU))
        storedU = row.meta._u;
    }),
  );
  const writeCursor = (value: Cursor) =>
    Effect.gen(function* () {
      const entity = yield* cursorEntity(value, storedU);
      const op = yield* options.cursors.tx.put(entity);
      return { op, u: entity.meta._u };
    });
  const transact = (ops: ReadonlyArray<unknown>, cursorU: string | null) =>
    retryLostRace(options.transact(ops)).pipe(
      Effect.tap(() =>
        Effect.sync(() => {
          if (cursorU !== null) storedU = cursorU;
        }),
      ),
    );

  // 3. Fail: the problem goes on the cursor row; what it synced stays.
  const writeProblem = (cause: unknown) =>
    Effect.gen(function* () {
      failing = true;
      const current = (yield* saved)?.value;
      const value: Cursor = {
        collection,
        scope,
        strategy: current?.strategy ?? strategy.name,
        state: (current?.state ?? encodeState(strategy.initial)) as Opaque,
        checkedAt: current?.checkedAt ?? null,
        problem: messageOf(cause),
        failures: (current?.failures ?? 0) + 1,
      };
      const { op, u } = yield* writeCursor(value);
      yield* transact([op], u);
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning(
          `[@kestack/std-toolkit/replica] could not record a failing Strategy of ${collection}/${scope}`,
          cause,
        ),
      ),
    );

  // 2. Keep
  const run = Effect.gen(function* () {
    const current = (yield* saved)?.value;
    // A cursor saved by another Strategy, or one that no longer fits, starts over.
    const state =
      current && current.strategy === strategy.name
        ? Option.getOrElse(decodeState(current.state), () => strategy.initial)
        : strategy.initial;
    let written: string | null = null;
    yield* strategy.run({ key, state }).pipe(
      Stream.runForEach((pulled) =>
        Effect.gen(function* () {
          const { kept, outdated } = yield* sortOut(
            options.schema,
            pulled.entities,
          );
          const encoded = encodeState(pulled.state) as Opaque;
          const text = JSON.stringify(encoded);
          // The first answer of a run, a change, or a recovery is written.
          const changed =
            written === null || text !== written || failing || kept.length > 0;
          const ops: unknown[] = yield* Effect.forEach(kept, (entity) =>
            options.entity.tx.put(entity),
          );
          const cursor =
            outdated || !changed
              ? null
              : yield* writeCursor({
                  collection,
                  scope,
                  strategy: strategy.name,
                  state: encoded,
                  checkedAt: yield* Clock.currentTimeMillis,
                  problem: null,
                  failures: 0,
                });
          for (let at = 0; at < ops.length || at === 0; at += CHUNK) {
            const chunk = ops.slice(at, at + CHUNK);
            const last = at + CHUNK >= ops.length;
            const batch =
              last && cursor !== null ? [...chunk, cursor.op] : chunk;
            if (batch.length > 0)
              yield* transact(batch, last ? (cursor?.u ?? null) : null);
          }
          if (!outdated && changed) {
            written = text;
            failing = false;
          }
          if (outdated) {
            stopped = true;
            yield* Effect.flatMap(Effect.service(OnOutdated), (tell) => tell);
            return yield* Effect.fail(new Outdated());
          }
        }),
      ),
    );
  });

  const kept = run.pipe(
    Effect.tapError((cause) =>
      cause instanceof Outdated ? Effect.void : writeProblem(cause),
    ),
    Effect.retry({
      while: (cause) => !(cause instanceof Outdated),
      schedule: Schedule.exponential(FIRST_RETRY).pipe(
        Schedule.modifyDelay(({ output }) =>
          Effect.succeed(Duration.min(output, LAST_RETRY)),
        ),
      ),
    }),
    Effect.ignore,
  );

  // 1. Lock: held while the Gate is open; told who fetches.
  const fetch = Effect.suspend(() =>
    stopped
      ? Effect.void
      : options
          .lock(
            Effect.andThen(
              Effect.sync(() => options.elsewhere(false)),
              kept,
            ),
            Effect.sync(() => options.elsewhere(true)),
          )
          .pipe(Effect.ensuring(Effect.sync(() => options.elsewhere(false)))),
  );

  return options.gate.pipe(
    Stream.changes,
    Stream.switchMap((open) =>
      open ? Stream.fromEffect(fetch) : Stream.empty,
    ),
    Stream.runDrain,
  );
};
