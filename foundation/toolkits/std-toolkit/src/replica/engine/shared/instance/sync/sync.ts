import {
  Clock,
  Context,
  Duration,
  Effect,
  Option,
  Result,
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
import { RetryAfter } from '../../../../shared/strategy/index.js';

const LAST_RETRY = Duration.seconds(30);

type Opaque = {} | null;

export const CursorRow = EntityESchema.make('ReplicaCursor', 'scope', {
  collection: Schema.String,
  strategy: Schema.String,
  state: ESchema.fromType<Opaque>(),
  checkedAt: Schema.NullOr(Schema.Finite),
  problem: Schema.NullOr(Schema.String),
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

const lostRace = (cause: unknown) =>
  (cause as { readonly reason?: { readonly _tag?: unknown } } | null)?.reason
    ?._tag === 'TransactFailed';

export const retryLostRace = <A, E, R>(write: Effect.Effect<A, E, R>) =>
  Effect.retry(write, { while: lostRace, times: LOST_RACE_RETRIES });

export interface ScopeSync<K, R> {
  readonly collection: string;
  readonly scope: string;
  readonly strategy: Strategy<K, any, R>;
  readonly key: K;
  readonly schema: AnyEntityESchema;
  readonly entity: Putting;
  readonly cursors: Cursors;
  readonly transact: (
    ops: ReadonlyArray<unknown>,
  ) => Effect.Effect<unknown, unknown, any>;
  readonly gate: Stream.Stream<boolean>;
  readonly lock: <A, E, Q>(
    effect: Effect.Effect<A, E, Q>,
    waiting: Effect.Effect<void>,
  ) => Effect.Effect<A, E, Q>;
  readonly elsewhere: (fetching: boolean) => void;
}

class Outdated {
  readonly _tag = 'Outdated';
}

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const CHUNK = 99;

const newerThan = (stored: string | null) =>
  Effect.map(nextUlid, (now) => {
    if (stored === null || now > stored) return now;
    const at = uTime(stored);
    return at === null || at < 0 || at >= 2 ** 48 - 1 ? now : ulid(at + 1);
  });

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
  let retries = 0;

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

  const run = Effect.gen(function* () {
    const current = (yield* saved)?.value;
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
          if (!outdated) retries = 0;
          if (outdated) {
            stopped = true;
            yield* Effect.flatMap(Effect.service(OnOutdated), (tell) => tell);
            return yield* Effect.fail(new Outdated());
          }
        }),
      ),
    );
  });

  const wait = Effect.flatMap(RetryAfter, (first) => {
    const delay = Duration.min(Duration.times(first, 2 ** retries), LAST_RETRY);
    retries += 1;
    return Effect.sleep(delay);
  });

  const attempt: Effect.Effect<void, never, any> = run.pipe(
    Effect.catchDefect((defect) => Effect.fail(defect)),
    Effect.catch((cause) =>
      cause instanceof Outdated
        ? Effect.void
        : writeProblem(cause).pipe(
            Effect.andThen(wait),
            Effect.andThen(Effect.suspend(() => attempt)),
          ),
    ),
  );

  const kept = Effect.suspend(() => {
    retries = 0;
    return attempt;
  });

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
