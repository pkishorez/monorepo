import { Effect, Fiber } from 'effect';
import { TestClock } from 'effect/testing';
import { expect, it } from 'vitest';
import { waitUntilKnown } from '../known-name.ts';
import type { NameAnswer } from '../known-name.ts';

const isToldAfter = (seconds: number, answers: ReadonlyArray<NameAnswer>) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const left = [...answers];
      const waiting = yield* waitUntilKnown(
        'https://ada.trycloudflare.com',
        () => Effect.sync(() => left.shift() ?? 'not yet'),
      ).pipe(Effect.forkChild({ startImmediately: true }));
      for (let second = 0; second < seconds; second++)
        yield* TestClock.adjust('1 second');
      const ended = waiting.pollUnsafe();
      yield* Fiber.interrupt(waiting);
      return ended !== undefined;
    }).pipe(Effect.provide(TestClock.layer())),
  );

it('tells an address only once its name is known, or nobody can say', async () => {
  for (const [seconds, answers, isTold] of [
    [2, ['not yet', 'not yet', 'known'], false],
    [3, ['not yet', 'not yet', 'known'], true],
    [1, ['no answer'], true],
    [119, [], false],
    [121, [], true],
  ] as const)
    expect(
      await isToldAfter(seconds, answers),
      `after ${seconds}s of ${JSON.stringify(answers)}`,
    ).toBe(isTold);
});
