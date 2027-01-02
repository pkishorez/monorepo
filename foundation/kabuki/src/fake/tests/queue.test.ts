import { Effect, Scheduler } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { makeQueue } from '../queue.ts';

afterEach(() => vi.restoreAllMocks());

const TURNS = 5;

const answersLate = () => {
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  let last: Promise<unknown> = Promise.resolve();
  vi.spyOn(crypto.subtle, 'digest').mockImplementation((name, data) => {
    const answer = last.then(async () => {
      for (let turn = 0; turn < TURNS; turn++)
        await new Promise((resolve) => setImmediate(resolve));
      return digest(name, data);
    });
    last = answer;
    return answer;
  });
};

it('is not quiet while WebCrypto still works for the app', async () => {
  answersLate();
  const queue = makeQueue();
  let hashed = 0;
  Effect.runFork(
    Effect.promise(() =>
      crypto.subtle.digest('SHA-256', new Uint8Array([1])),
    ).pipe(
      Effect.andThen(Effect.sync(() => void hashed++)),
      Effect.repeat({ times: 2 }),
      Effect.provideService(Scheduler.Scheduler, queue.scheduler),
    ),
  );

  await Effect.runPromise(queue.settle(5_000));

  expect(hashed).toBe(3);
});
