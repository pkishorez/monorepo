import { Effect, Fiber, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Voice } from '@kestack/plugin-voice';
import { voice } from '@kestack/plugin-voice/fake';
import { Microphone } from '../contract/index.ts';
import { microphoneLayer } from '../real/index.ts';

const TALK = {
  talkId: 'a-talk',
  title: 'New chat',
  computerId: 'ada-macbook',
  chatId: null,
};

const ADA = { owner: 'ada' };

const actor = {
  get: Effect.succeed({ state: { who: { account: { id: 'ada' } } } }),
  send: () => Effect.void,
  until: () => Effect.never,
} as unknown as Parameters<typeof microphoneLayer>[0];

const run = <A, E>(
  checks: (
    press: (control: string) => Effect.Effect<unknown>,
  ) => Effect.Effect<A, E, Voice | Scope.Scope>,
) => {
  const world = FakeWorld.make([voice]);
  return Effect.runPromise(
    checks((control) => Effect.orDie(world.control('voice', control, {}))).pipe(
      Effect.scoped,
      Effect.provide(world.layer),
      Effect.provide(TestClock.layer()),
    ),
  );
};

const microphone = Layer.build(microphoneLayer(actor));

const keepOne = Effect.scoped(
  Effect.map(
    Effect.flatMap(Voice, ({ record }) => record(ADA)),
    ({ id }) => id,
  ),
);

it('forgets what was left behind a day ago, and keeps what is newer', () =>
  run(() =>
    Effect.gen(function* () {
      const { notes } = yield* Voice;
      yield* keepOne;
      yield* TestClock.adjust('23 hours');
      const recent = yield* keepOne;
      yield* TestClock.adjust('2 hours');
      yield* microphone;
      yield* TestClock.adjust('1 millis');
      expect((yield* notes.list).map(({ id }) => id)).toEqual([recent]);
    }),
  ));

it('stops and forgets what was still recording before a reload', () =>
  run(() =>
    Effect.gen(function* () {
      const { record, current, notes } = yield* Voice;
      yield* record(ADA);
      yield* microphone;
      yield* TestClock.adjust('1 millis');
      expect(yield* current).toBeNull();
      expect(yield* notes.list).toEqual([]);
    }),
  ));

it('ends a recording that a phone call pauses, and says it was cut off', () =>
  run((press) =>
    Effect.gen(function* () {
      const context = yield* microphone;
      yield* TestClock.adjust('1 millis');
      const { current, notes } = yield* Voice;
      const recording = yield* Effect.provideContext(
        Effect.flatMap(Microphone, ({ take }) =>
          Effect.flatMap(take(TALK), ({ record }) => record),
        ),
        context,
      );
      yield* TestClock.adjust('1 second');
      expect(yield* notes.list).toMatchObject([ADA]);
      yield* press('TakeMicrophoneAway');
      const all = yield* Stream.runCollect(recording.changes);
      expect(all.at(-1)).toMatchObject({ state: 'Interrupted', draft: [] });
      expect(yield* current).toBeNull();
    }),
  ));

it('keeps nothing when it is given up just as the recording begins', () =>
  run(() =>
    Effect.gen(function* () {
      const real = yield* Voice;
      const cutAsItBegins = Layer.succeed(Voice)({
        ...real,
        record: (to) =>
          Effect.tap(real.record(to), () =>
            Effect.withFiber((fiber) =>
              Effect.sync(() => fiber.interruptUnsafe()),
            ),
          ),
      });
      const context = yield* Effect.provide(microphone, cutAsItBegins);
      const talking = yield* Effect.forkChild(
        Effect.scoped(
          Effect.flatMap(Microphone, ({ take }) =>
            Effect.flatMap(take(TALK), ({ record }) => record),
          ),
        ).pipe(Effect.provideContext(context)),
      );
      yield* Fiber.await(talking);
      expect(yield* real.notes.list).toEqual([]);
    }),
  ));
