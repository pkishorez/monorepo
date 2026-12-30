import { Effect, Exit, Fiber, Layer, Option, Stream } from 'effect';
import type { Scope } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { FakeWorld, Move } from '@kestack/kabuki/fake';
import { KabukiSession } from '../contract/index.ts';
import type { PossibleMove } from '../contract/index.ts';
import { inPage } from '../real/index.ts';
import { running } from './diary.ts';
import { Lamp, lampWorld, lights } from './lamp.ts';
import type { Lights } from './lamp.ts';

const ON = 'Lamp/the-lights-go-on';
const DIM = 'Lamp/dim-it';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const opened = (world: FakeWorld<Lights> = lampWorld()) =>
  Effect.gen(function* () {
    const lamp = yield* running(Lamp, world.layer);
    const session = yield* Effect.provide(
      Effect.service(KabukiSession),
      inPage(lamp.app, world),
    );
    return { ...lamp, session };
  });

const possible = (session: KabukiSession['Service'], id: string) =>
  session.moves().pipe(
    Stream.filter((moves) => moves.some((one) => one.id === id)),
    Stream.runHead,
    Effect.map(Option.getOrThrow<ReadonlyArray<PossibleMove>>),
  );

const aTurn = Effect.promise(
  () => new Promise((resolve) => setTimeout(resolve, 0)),
);

const draw = (html: string) => {
  document.body.innerHTML = html;
};

afterEach(() => {
  draw('');
  vi.restoreAllMocks();
});

it('lists what can happen now, and says so again once the app moves on', () =>
  run(
    Effect.gen(function* () {
      const { session } = yield* opened();
      expect(yield* possible(session, ON)).toEqual([
        {
          id: ON,
          name: 'The lights go on',
          about: 'The power is back',
          actor: 'Lamp',
          path: 'Lamp',
          steps: [
            { label: 'wait 1s', isGap: true, isOnScreen: false, seconds: 1 },
            { label: 'lights: Switched', isGap: false, isOnScreen: false },
          ],
        },
      ]);
      const next = yield* Effect.forkScoped(possible(session, DIM));
      yield* session.control({
        fake: 'lights',
        control: 'Switched',
        payload: { on: true },
      });
      expect((yield* Fiber.join(next)).map(({ id }) => id)).toEqual([DIM]);
    }),
  ));

it('plays one, telling each step', () =>
  run(
    Effect.gen(function* () {
      const { session, runtime } = yield* opened();
      yield* possible(session, ON);
      const steps = yield* Stream.runCollect(
        session.move({ id: ON, speed: 0 }),
      );
      expect([...steps]).toEqual([
        { at: 0, total: 2, label: 'wait 1s' },
        { at: 1, total: 2, label: 'lights: Switched' },
      ]);
      yield* possible(session, DIM);
      expect(runtime.snapshot.root.model).toMatchObject({ on: true });
    }),
  ));

it('stops in a gap when it is no longer listened to', () =>
  run(
    Effect.gen(function* () {
      const { session } = yield* opened();
      yield* possible(session, ON);
      const first = yield* Stream.runHead(session.move({ id: ON, speed: 1 }));
      expect(first).toEqual(Option.some({ at: 0, total: 2, label: 'wait 1s' }));
      expect((yield* possible(session, ON)).map(({ id }) => id)).toEqual([ON]);
    }),
  ));

it('clicks the app’s own button, never one of DevTools with the same name', () =>
  run(
    Effect.gen(function* () {
      const { session } = yield* opened();
      yield* session.control({
        fake: 'lights',
        control: 'Switched',
        payload: { on: true },
      });
      yield* possible(session, DIM);
      draw(
        '<div data-outside-app><button>Dim</button></div><button>Dim</button>',
      );
      const clicked: Array<number> = [];
      document
        .querySelectorAll('button')
        .forEach((button, at) =>
          button.addEventListener('click', () => clicked.push(at)),
        );
      yield* Stream.runDrain(session.move({ id: DIM, speed: 0 }));
      expect(clicked).toEqual([1]);
    }),
  ));

it('says which step could not be taken, and that one cannot happen now', () =>
  run(
    Effect.gen(function* () {
      const { session } = yield* opened();
      yield* possible(session, ON);
      const gone = yield* Effect.exit(
        Stream.runDrain(session.move({ id: DIM, speed: 0 })),
      );
      expect(Exit.isFailure(gone) && gone.cause.reasons[0]).toMatchObject({
        error: {
          _tag: 'MoveRefused',
          id: DIM,
          at: null,
          reason: 'It cannot happen now',
        },
      });
    }),
  ));

it('goes on when a Moves function throws: it lists none, and the Console says why', () =>
  run(
    Effect.gen(function* () {
      const said = vi.spyOn(console, 'error').mockImplementation(() => {});
      const world = FakeWorld.make([lights], {
        moves: [
          Move.for(Lamp, ({ model }) => {
            if (!model.on) throw new Error('it is dark');
            return [Move.make('Dim it', [])];
          }),
        ],
      });
      const { session } = yield* opened(world);
      expect(yield* Stream.runHead(session.moves())).toEqual(Option.some([]));
      expect(said).toHaveBeenCalledTimes(1);
      const next = yield* Effect.forkScoped(possible(session, DIM));
      yield* session.control({
        fake: 'lights',
        control: 'Switched',
        payload: { on: true },
      });
      expect((yield* Fiber.join(next)).map(({ id }) => id)).toEqual([DIM]);
    }),
  ));

it('asks an app for its Moves only once its fakes are up', () =>
  run(
    Effect.gen(function* () {
      const said = vi.spyOn(console, 'error').mockImplementation(() => {});
      const world = FakeWorld.make([lights], {
        moves: [
          Move.for(Lamp, (_, now) => [
            !lights.now(now).on && Move.make('The lights go on', []),
          ]),
        ],
      });
      const { app } = yield* running(Lamp, lampWorld().layer);
      const session = yield* Effect.provide(
        Effect.service(KabukiSession),
        inPage(app, world),
      );
      const first = yield* Effect.forkScoped(Stream.runHead(session.moves()));
      yield* aTurn;
      yield* Layer.build(world.layer);
      const moves = Option.getOrThrow(yield* Fiber.join(first));
      expect(moves.map(({ id }) => id)).toEqual([ON]);
      expect(said).not.toHaveBeenCalled();
    }),
  ));
