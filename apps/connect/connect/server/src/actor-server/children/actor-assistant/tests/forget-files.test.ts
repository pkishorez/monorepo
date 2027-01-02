import { Clock, Effect, Layer } from 'effect';
import { TestClock } from 'effect/testing';
import { expect, it } from 'vitest';
import { UploadFiles } from '../../../../services/upload-files/contract/index.ts';
import { forgetFilesIn } from '../shared/index.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const onLaptop = <A, E, R>(
  test: (sleepFor: (time: number) => void) => Effect.Effect<A, E, R>,
) =>
  Effect.gen(function* () {
    const clock = yield* Clock.Clock;
    let slept = 0;
    return yield* test((time) => {
      slept += time;
    }).pipe(
      Effect.provideService(Clock.Clock, {
        ...clock,
        currentTimeMillisUnsafe: () => clock.currentTimeMillisUnsafe() + slept,
        currentTimeMillis: Effect.map(
          clock.currentTimeMillis,
          (now) => now + slept,
        ),
      }),
    );
  });

it('deletes files only once the Computer was awake for an hour, and those of a chat 48 hours after it was removed', () => {
  const done: Array<string> = [];
  const files = Layer.mock(UploadFiles)({
    forgetChat: (chatId) => Effect.sync(() => void done.push(chatId)),
    forgetLeftOvers: (chatIds) =>
      Effect.sync(() => void done.push(`all but ${chatIds.join()}`)),
  });
  return Effect.runPromise(
    onLaptop((sleepFor) =>
      Effect.gen(function* () {
        yield* Effect.forkChild(
          forgetFilesIn(
            Effect.succeed([
              { chatId: 'stays', removedAt: null },
              { chatId: 'removed', removedAt: 0 },
              { chatId: 'just-removed', removedAt: 20 * HOUR },
            ]),
          ),
        );
        yield* TestClock.adjust(50 * MINUTE);
        sleepFor(60 * HOUR);
        yield* TestClock.adjust(50 * MINUTE);
        expect(done).toEqual([]);
        yield* TestClock.adjust(15 * MINUTE);
        expect(done).toEqual(['removed', 'all but stays,removed,just-removed']);
      }),
    ).pipe(Effect.provide(files), Effect.provide(TestClock.layer())),
  );
});
