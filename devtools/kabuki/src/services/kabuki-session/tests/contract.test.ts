import { Effect, Layer, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { KabukiSession } from '../contract/index.ts';
import type { PossibleMove } from '../contract/index.ts';
import { session } from '../fake/index.ts';
import { inPage } from '../real/index.ts';
import { running } from './diary.ts';
import { Lamp, lampWorld } from './lamp.ts';

const lamp = Layer.unwrap(
  Effect.gen(function* () {
    const world = lampWorld();
    const { app } = yield* running(Lamp, world.layer);
    return inPage(app, world);
  }),
);

const notes = Layer.unwrap(
  Effect.gen(function* () {
    const world = FakeWorld.make([session]);
    const built = yield* Layer.build(world.layer);
    yield* Effect.orDie(world.control('session', 'Saves', {}));
    return Layer.succeedContext(built);
  }),
);

const possible = (
  { moves }: KabukiSession['Service'],
  holds: (moves: ReadonlyArray<PossibleMove>) => boolean,
) =>
  moves().pipe(
    Stream.filter(holds),
    Stream.runHead,
    Effect.map(Option.getOrThrow<ReadonlyArray<PossibleMove>>),
  );

const keepsTheContract = (layer: Layer.Layer<KabukiSession>) => {
  const check = <E>(
    then: (session: KabukiSession['Service']) => Effect.Effect<void, E>,
  ) =>
    Effect.runPromise(
      Effect.provide(
        Effect.flatMap(Effect.service(KabukiSession), then),
        layer,
      ),
    );

  it('plays a Move step by step, and then no longer lists it', () =>
    check((session) =>
      Effect.gen(function* () {
        const [move] = yield* possible(session, (moves) => moves.length > 0);
        const { id, steps } = move!;
        const told = yield* Stream.runCollect(session.move({ id, speed: 0 }));
        expect([...told]).toEqual(
          steps.map(({ label }, at) => ({ at, total: steps.length, label })),
        );
        yield* possible(session, (moves) =>
          moves.every((one) => one.id !== id),
        );
        const refused = yield* Effect.flip(
          Stream.runDrain(session.move({ id, speed: 0 })),
        );
        expect(refused).toMatchObject({ _tag: 'MoveRefused', id, at: null });
      }),
    ));

  it('plays a Scene it lists, and refuses one it does not know', () =>
    check((session) =>
      Effect.gen(function* () {
        const [scene] = yield* session.scenes();
        const played = yield* session.play({ id: scene!.id });
        expect(played).toMatchObject({
          id: scene!.id,
          ok: true,
          failure: null,
        });
        const refused = yield* Effect.flip(session.play({ id: 'no-such' }));
        expect(refused).toMatchObject({ _tag: 'SceneRefused', id: 'no-such' });
      }),
    ));
};

describe('the Fake', () => keepsTheContract(notes));

describe('an app in this page', () => keepsTheContract(lamp));
