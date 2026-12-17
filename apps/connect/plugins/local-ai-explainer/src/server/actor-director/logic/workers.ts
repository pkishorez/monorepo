import { Cause, Duration, Effect, Queue, Schedule } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Journal } from '../../services/journal/contract/index.ts';
import { Studio } from '../../services/studio/contract/index.ts';
import type { DirectorShape } from './shared/index.ts';

const AGAIN_AFTER = Duration.minutes(1);

const WHY_SHOWN = 160;

const AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

export const anyTime: WorkersOf<typeof DirectorShape> = {
  keep: {
    while: ({ state }) => state._tag !== 'Recovering',
    run: (self) =>
      Effect.gen(function* () {
        const journal = yield* Journal;
        const { model } = yield* self.get;
        const kept = new Map(model.entries.map((entry) => [entry.id, entry]));
        const changes = yield* self.changes;
        while (true) {
          const { model: now } = yield* Queue.take(changes);
          yield* Effect.forEach(
            now.entries.filter((entry) => kept.get(entry.id) !== entry),
            (entry) =>
              Effect.suspend(() =>
                journal.save(entry, kept.has(entry.id) ? 'update' : 'insert'),
              ).pipe(
                Effect.tapError((error) =>
                  Effect.logWarning(
                    'A journal entry could not be kept; trying again',
                    error,
                  ),
                ),
                Effect.retry(AGAIN),
                Effect.orDie,
                Effect.andThen(Effect.sync(() => kept.set(entry.id, entry))),
              ),
            { discard: true },
          );
        }
      }),
  },
};

export const recovering: WorkersOf<typeof DirectorShape, 'Recovering'> = {
  load: {
    run: (self) =>
      Effect.gen(function* () {
        const rows = yield* (yield* Studio).load;
        const entries = yield* (yield* Journal).load;
        yield* self.send({ _tag: 'Recovered', rows, entries });
      }).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.interrupt
            : Effect.asVoid(
                self.send({ _tag: 'Unrecovered', why: Cause.pretty(cause) }),
              ),
        ),
      ),
  },
};

export const preparing: WorkersOf<typeof DirectorShape, 'Preparing'> = {
  setup: {
    run: (self) =>
      Effect.gen(function* () {
        const studio = yield* Studio;
        yield* studio.said('Preparing Remotion, browser and Kokoro', 'success');
        const done = yield* Effect.exit(studio.setup);
        if (done._tag === 'Success') {
          yield* studio.said('Ready', 'success');
          return yield* self.send({ _tag: 'Prepared' });
        }
        if (Cause.hasInterruptsOnly(done.cause)) return yield* Effect.interrupt;
        const error = Cause.squash(done.cause);
        const why =
          'Setup needs attention. ' +
          (typeof error === 'object' && error !== null && 'why' in error
            ? String(error.why)
            : error instanceof Error
              ? error.message
              : String(error)
          ).slice(0, WHY_SHOWN) +
          ' · Retrying in one minute';
        yield* studio.said(why, 'warning');
        yield* self.send({ _tag: 'Unprepared', why });
      }),
  },
};

export const retrying: WorkersOf<typeof DirectorShape, 'Retrying'> = {
  wait: {
    run: (self) =>
      Effect.andThen(Effect.sleep(AGAIN_AFTER), self.send({ _tag: 'Again' })),
  },
};
