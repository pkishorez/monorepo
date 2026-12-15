import { Cause, Clock, Effect, Exit, Stream } from 'effect';
import type { Broadcast, Lock } from '../../../../contract/index.js';
import { isMessage, requestId } from './requests.js';
import type { Message, Requests } from './requests.js';
import { freshFor, messageOf } from './status.js';
import type { SavedSync, StatusEvent } from './status.js';
import { waitToRetry } from './strategies/index.js';
import type {
  Pulled,
  RowCodec,
  RunPhase,
  Strategy,
} from './strategies/index.js';

export interface RunOptions<Row, R> {
  readonly strategy: Strategy<Row, R>;
  readonly rows: RowCodec<Row>;
  readonly held: () => ReadonlyMap<string, Row>;
  readonly gate: Stream.Stream<boolean, never, R> | null;
  readonly staleTime: number | null;
  readonly lock: Lock | null;
  readonly lockName: string;
  readonly broadcast: Broadcast | null;
  readonly topic: string;
  readonly publish: (event: StatusEvent) => void;
  readonly stale: () => boolean;
  readonly requests: Requests;
  readonly saved: Effect.Effect<SavedSync | undefined>;
  readonly save: (
    put: ReadonlyArray<Row>,
    remove: ReadonlyArray<string>,
    saved: SavedSync,
    missing: ReadonlyArray<string>,
  ) => Effect.Effect<void, unknown>;
}

const STEADY: ReadonlyArray<RunPhase> = ['idle', 'polling', 'live'];

interface Health {
  failures: number;
  lastError: string | null;
  phase: RunPhase | null;
}

const keptWith = (
  kept: SavedSync | undefined,
  failures: number,
  error: string | null,
): SavedSync => ({
  state: kept?.state ?? null,
  checkedAt: kept?.checkedAt ?? null,
  stale: kept?.stale ?? false,
  failures,
  error,
  hasOlder: kept?.hasOlder ?? false,
});

const leaderOf = <Row, R>(options: RunOptions<Row, R>) => {
  const { requests } = options;
  const publish = (event: StatusEvent) =>
    Effect.sync(() => options.publish(event));
  const health: Health = { failures: 0, lastError: null, phase: null };

  const saveHealth = Effect.gen(function* () {
    const kept = yield* options.saved;
    yield* options
      .save([], [], keptWith(kept, health.failures, health.lastError), [])
      .pipe(Effect.ignore);
  });

  const recovered = Effect.suspend(() => {
    if (health.failures === 0) return Effect.void;
    health.failures = 0;
    health.lastError = null;
    return Effect.andThen(saveHealth, publish({ _tag: 'Recovered' }));
  });

  const emit = (pulled: Pulled<Row>) =>
    Effect.gen(function* () {
      const checkedAt = yield* Clock.currentTimeMillis;
      yield* options.save(
        pulled.put,
        pulled.remove,
        {
          state: pulled.state,
          checkedAt,
          stale: false,
          failures: health.failures,
          error: health.lastError,
          hasOlder: pulled.hasOlder,
        },
        pulled.missing ?? [],
      );
      yield* publish({
        _tag: 'Fetched',
        checkedAt,
        hasOlder: pulled.hasOlder,
        state: pulled.state,
      });
      if (health.phase === 'live') yield* recovered;
    });

  const phase = (next: RunPhase) =>
    Effect.gen(function* () {
      health.phase = next;
      yield* publish({ _tag: 'Phase', phase: next });
      if (next === 'idle' || next === 'polling') yield* recovered;
      if (STEADY.includes(next)) yield* requests.settle;
    });

  const older = <E, Q>(page: Effect.Effect<void, E, Q>) =>
    Effect.forever(
      requests.nextOlder.pipe(
        Effect.andThen(publish({ _tag: 'Older', loading: true })),
        Effect.andThen(page),
        Effect.ensuring(publish({ _tag: 'Older', loading: false })),
      ),
    );

  const runner = (saved: SavedSync | undefined) => ({
    rows: options.rows,
    held: options.held,
    saved: saved?.state ?? undefined,
    emit,
    phase,
    recovered,
    older,
  });

  const waitWhileFresh = (saved: SavedSync | undefined) =>
    Effect.gen(function* () {
      if (requests.waiting() || options.staleTime === null) return;
      if (saved === undefined || saved.stale || saved.failures > 0) return;
      const now = yield* Clock.currentTimeMillis;
      const wait = freshFor(saved.checkedAt, options.staleTime, now, now);
      if (wait <= 0) return;
      yield* publish({ _tag: 'Phase', phase: 'idle' });
      yield* Effect.raceFirst(Effect.sleep(wait), requests.nextRefresh);
    });

  const failed = (cause: Cause.Cause<unknown>) =>
    Effect.gen(function* () {
      health.failures += 1;
      const error = Cause.squash(cause);
      health.lastError = messageOf(error);
      yield* saveHealth;
      yield* publish({ _tag: 'Failed', failures: health.failures, error });
      yield* requests.settle;
      yield* Effect.raceFirst(
        waitToRetry(health.failures),
        requests.nextRefresh,
      );
    });

  const succeeded = Effect.gen(function* () {
    yield* recovered;
    yield* requests.settle;
    if (options.staleTime !== null && options.staleTime > 0) return;
    health.phase = 'idle';
    yield* publish({ _tag: 'Phase', phase: 'idle' });
    yield* requests.nextRefresh;
  });

  const cycle = Effect.gen(function* () {
    yield* waitWhileFresh(yield* options.saved);
    yield* requests.adopt;
    const exit = yield* Effect.exit(
      Effect.raceFirst(
        Effect.as(
          options.strategy.run(runner(yield* options.saved)),
          'done' as const,
        ),
        Effect.as(requests.nextRefresh, 'refresh' as const),
      ),
    );
    health.phase = null;
    if (Exit.isSuccess(exit))
      return exit.value === 'refresh' ? undefined : yield* succeeded;
    if (Cause.hasInterruptsOnly(exit.cause)) return yield* Effect.interrupt;
    yield* failed(exit.cause);
  });

  const joined = Effect.gen(function* () {
    if (health.phase === 'idle' || health.phase === 'polling')
      return yield* Effect.asVoid(requests.refresh(requestId(), false));
    if (health.phase !== 'live') return;
    const kept = yield* options.saved;
    if (kept === undefined) return;
    const checkedAt = yield* Clock.currentTimeMillis;
    yield* Effect.ignore(
      options.save([], [], { ...kept, checkedAt, stale: false }, []),
    );
  });

  const heard = (message: Message) => {
    switch (message._tag) {
      case 'Ask':
        return message.request === 'older'
          ? requests.older
          : Effect.asVoid(requests.refresh(message.id, true));
      case 'Joined':
        return joined;
      case 'Done':
        return Effect.void;
    }
  };

  const asks =
    options.broadcast === null
      ? Effect.void
      : Effect.forkScoped(
          Stream.runForEach(
            options.broadcast.listen(options.topic),
            (message) => (isMessage(message) ? heard(message) : Effect.void),
          ),
          { startImmediately: true },
        );

  return Effect.scoped(
    Effect.gen(function* () {
      yield* publish({ _tag: 'Leading' });
      yield* asks;
      yield* Effect.forever(cycle);
    }),
  );
};

const answers = (options: RunOptions<unknown, unknown>) =>
  options.broadcast === null
    ? Effect.void
    : Effect.forkScoped(
        Stream.runForEach(options.broadcast.listen(options.topic), (message) =>
          Effect.sync(() => {
            if (isMessage(message) && message._tag === 'Done')
              options.requests.answered(message.id);
          }),
        ),
        { startImmediately: true },
      );

export const runPartition = <Row, R>(
  options: RunOptions<Row, R>,
): Effect.Effect<void, never, R> => {
  const publish = (event: StatusEvent) =>
    Effect.sync(() => options.publish(event));
  const leader = leaderOf(options);
  const following = Effect.andThen(
    publish({ _tag: 'Following' }),
    Effect.suspend(() =>
      options.broadcast !== null && options.stale()
        ? options.broadcast.send(options.topic, { _tag: 'Joined' })
        : Effect.void,
    ),
  );
  const guarded = (
    options.lock === null
      ? leader
      : options.lock(options.lockName, leader, following)
  ).pipe(Effect.ensuring(options.requests.settleAll));
  const gated =
    options.gate === null
      ? guarded
      : options.gate.pipe(
          Stream.changes,
          Stream.switchMap((open) =>
            Stream.fromEffect(
              open
                ? Effect.andThen(publish({ _tag: 'Unpaused' }), guarded)
                : publish({ _tag: 'Paused' }),
            ),
          ),
          Stream.runDrain,
        );
  return Effect.scoped(
    Effect.andThen(answers(options as RunOptions<unknown, unknown>), gated),
  ).pipe(Effect.asVoid);
};
