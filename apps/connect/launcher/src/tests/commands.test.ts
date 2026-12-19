import { Effect, Fiber } from 'effect';
import { TestConsole } from 'effect/testing';
import { expect, it } from 'vitest';
import { connect, status, stop } from '../commands/index.ts';
import type { Needs } from '../running.ts';
import { world } from '../world.ts';
import type { Background } from '@kestack/cli-platform';

const program = { file: 'connect.mjs', args: ['background'] };

const inTerminal = async <E>(
  work: Effect.Effect<unknown, E, Needs | Background>,
) => {
  const { lines, outcome } = await Effect.runPromise(
    Effect.gen(function* () {
      const outcome = yield* Effect.result(work);
      return { outcome, lines: yield* TestConsole.logLines };
    }).pipe(Effect.provide([world.layer, TestConsole.layer])),
  );
  expect(outcome._tag).toBe('Success');
  return lines.join('\n');
};

const signedIn = world.control('signIn', 'SignInElsewhere', {
  email: 'ada',
  name: '',
});

it('signs in, turns Connect on, and says so', async () => {
  const told = await inTerminal(
    Effect.gen(function* () {
      const asking = yield* Effect.forkChild(connect(program));
      yield* Effect.sleep('20 millis');
      yield* signedIn;
      yield* Fiber.join(asking);
    }),
  );
  expect(told).toBe(
    [
      'Signed in as ada@kestack.test.',
      'Connect is running, and starts by itself when you log in. You can close this window.',
    ].join('\n'),
  );
});

it('says when it runs already, and when it was updated', async () => {
  const told = await inTerminal(
    Effect.gen(function* () {
      yield* signedIn;
      yield* world.control('background', 'RunAnotherVersion', {});
      yield* connect(program);
      yield* connect(program);
    }),
  );
  expect(told).toContain('Connect is updated and running.');
  expect(told).toContain('Connect is already running, all good.');
});

it('says how Connect is doing, and stops it', async () => {
  const told = await inTerminal(
    Effect.gen(function* () {
      yield* status;
      yield* signedIn;
      yield* connect(program);
      yield* status;
      yield* stop;
      yield* status;
    }),
  );
  expect(told.match(/Connect is off/g)).toHaveLength(3);
  expect(told).toContain('Connect is on.\nSigned in as ada@kestack.test.');
});
