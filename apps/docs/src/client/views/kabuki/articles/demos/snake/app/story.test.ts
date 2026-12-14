import { Effect, Layer, PubSub, Stream } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Path, Runtime, Snapshot } from '@kestack/kabuki';
import type { Entry } from '@kestack/kabuki/types';
import type { Runtime as Running } from '@kestack/kabuki';
import { describe, expect, it } from 'vitest';
import { BACK, FALL, HIT, RECOVER, REWIND, TICK, wrap } from './rules.ts';
import { Keyboard } from './capabilities/keyboard.ts';
import { Seed } from './capabilities/seed.ts';
import type { Press } from './capabilities/keyboard.ts';
import { StageLive } from './stage/stage.ts';

const to = (text: string) => Path.check(StageLive, text)!;

const GAME = to('Stage/Playing:game');

const timed = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(TestClock.layer())),
  );

const started = (seed = 'test') =>
  Effect.gen(function* () {
    const keys = yield* PubSub.unbounded<Press>();
    const app = yield* Runtime.scoped(StageLive, {
      layer: Layer.mergeAll(
        Layer.succeed(Keyboard, { presses: Stream.fromPubSub(keys) }),
        Layer.succeed(Seed, { seed }),
      ),
      running: false,
    });
    const start = app.snapshot;
    const log: Array<Entry> = [];
    app.subscribe((entries) => {
      log.push(...entries);
    });
    void app.start();
    const press = (key: Press) =>
      PubSub.publish(keys, key).pipe(Effect.andThen(Effect.yieldNow));
    yield* Effect.yieldNow;
    return { app, press, start, log };
  });

const playing = (seed?: string) =>
  Effect.gen(function* () {
    const game = yield* started(seed);
    yield* game.press('space');
    return game;
  });

const ticks = (n: number) => TestClock.adjust(`${n * TICK} millis`);
const after = (millis: number) =>
  Effect.yieldNow.pipe(Effect.andThen(TestClock.adjust(`${millis} millis`)));
const REWOUND = HIT + (REWIND - 1) * BACK + RECOVER;

const game = (app: Running) =>
  Snapshot.at(app.snapshot, GAME) as
    | undefined
    | {
        state: { _tag: string };
        model: {
          track: ReadonlyArray<{ x: number; y: number }>;
          at: number;
          length: number;
          food: { x: number; y: number } | null;
        };
      };

const head = (app: Running) => {
  const model = game(app)!.model;
  return wrap(model.track[model.at]!);
};

const grown = (seed?: string) =>
  Effect.gen(function* () {
    const playing_ = yield* playing(seed);
    yield* ticks(2);
    for (const x of [7, 8]) {
      playing_.app.at(GAME)?.send({ _tag: 'FoodPlaced', x, y: 6 });
      yield* ticks(1);
    }
    return playing_;
  });

const bite = (press: (key: Press) => Effect.Effect<void>) =>
  Effect.gen(function* () {
    for (const key of ['down', 'left', 'up'] as const) {
      yield* press(key);
      yield* ticks(1);
    }
  });

const workers = (app: Running, path: Path) =>
  (app.at(path)?.workers ?? []).map((worker) => worker.name);

describe('Snake', () => {
  it('Space starts a game: the Stage Invokes a Game, Running its Workers', () =>
    timed(
      Effect.gen(function* () {
        const { app, press } = yield* started();
        expect(app.snapshot.root.state).toEqual({ _tag: 'Ready' });
        yield* press('space');
        expect(app.snapshot.root.state).toEqual({ _tag: 'Playing' });
        expect(workers(app, GAME)).toEqual(
          expect.arrayContaining(['tick', 'steer']),
        );
        expect(workers(app, to('Stage'))).toEqual([]);
      }),
    ));

  it('each tick moves the head one cell; food is placed by a Message', () =>
    timed(
      Effect.gen(function* () {
        const { app } = yield* playing();
        expect(game(app)!.model.food).not.toBeNull();
        expect(head(app)).toEqual({ x: 4, y: 6 });
        yield* ticks(2);
        expect(head(app)).toEqual({ x: 6, y: 6 });
      }),
    ));

  it('a turn waits for the next tick, and a turn back on itself is ignored', () =>
    timed(
      Effect.gen(function* () {
        const { app, press } = yield* playing();
        yield* press('left');
        yield* ticks(1);
        expect(head(app)).toEqual({ x: 5, y: 6 });
        yield* press('up');
        yield* ticks(1);
        expect(head(app)).toEqual({ x: 5, y: 5 });
      }),
    ));

  it('eating grows the snake and scores through the Referee', () =>
    timed(
      Effect.gen(function* () {
        const { app } = yield* playing();
        app.at(GAME)?.send({ _tag: 'FoodPlaced', x: 5, y: 6 });
        yield* ticks(1);
        expect(game(app)!.model.length).toBe(4);
        expect(app.snapshot.root.model).toMatchObject({ score: 1, best: 1 });
      }),
    ));

  it('there are no walls: off one edge, on at the other', () =>
    timed(
      Effect.gen(function* () {
        const { app } = yield* playing();
        yield* ticks(8);
        expect(head(app)).toEqual({ x: 0, y: 6 });
        expect(app.snapshot.root.model).toMatchObject({ lives: 3 });
      }),
    ));

  it('a bite plays out in States: shown, then back a cell at a time, then on', () =>
    timed(
      Effect.gen(function* () {
        const { app, press } = yield* grown();
        expect(game(app)!.model.length).toBe(5);
        yield* bite(press);
        const bitten = game(app)!.model.at;
        expect(game(app)!.state).toEqual({ _tag: 'Bitten', back: REWIND });
        expect(app.snapshot.root.model).toMatchObject({ lives: 2 });
        expect(workers(app, GAME)).toEqual(['controls', 'rewind']);

        yield* after(HIT);
        expect(game(app)!.model.at).toBe(bitten - 1);
        yield* after(BACK);
        expect(game(app)!.model.at).toBe(bitten - 2);
        yield* after(BACK);
        expect(game(app)!.model.at).toBe(bitten - REWIND);
        expect(head(app)).toEqual({ x: 7, y: 6 });
        expect(game(app)!.state).toEqual({ _tag: 'Recovering' });

        yield* after(RECOVER);
        expect(game(app)!.state).toEqual({ _tag: 'Running' });
        yield* ticks(1);
        expect(head(app)).toEqual({ x: 8, y: 6 });
      }),
    ));

  it('the last bite is shown, then the game ends: the Game and its Workers stop', () =>
    timed(
      Effect.gen(function* () {
        const { app, press } = yield* grown();
        for (const _ of [1, 2]) {
          yield* bite(press);
          yield* after(REWOUND);
          yield* ticks(1);
        }
        yield* bite(press);
        expect(game(app)!.state).toEqual({ _tag: 'Crashed' });
        expect(app.snapshot.root.state).toEqual({ _tag: 'Playing' });

        yield* after(FALL);
        const over = app.snapshot.root.state;
        expect(over._tag).toBe('Over');
        if (over._tag === 'Over') expect(over.body).toHaveLength(5);
        expect(game(app)).toBeUndefined();
        expect(workers(app, GAME)).toEqual([]);
        expect(workers(app, to('Stage'))).toEqual(['start']);

        yield* press('space');
        expect(app.snapshot.root.state).toEqual({ _tag: 'Playing' });
        expect(game(app)).toBeDefined();
      }),
    ));

  it('Space pauses: the tick Worker stops until Space again', () =>
    timed(
      Effect.gen(function* () {
        const { app, press } = yield* playing();
        yield* press('space');
        expect(game(app)!.state).toEqual({ _tag: 'Paused' });
        expect(workers(app, GAME)).not.toContain('tick');
        yield* ticks(5);
        expect(head(app)).toEqual({ x: 4, y: 6 });
        yield* press('space');
        yield* ticks(1);
        expect(head(app)).toEqual({ x: 5, y: 6 });
      }),
    ));

  it('Space during a rewind skips the rest of it, and plays on at once', () =>
    timed(
      Effect.gen(function* () {
        const { app, press } = yield* grown();
        yield* bite(press);
        const bitten = game(app)!.model.at;
        yield* press('space');
        expect(game(app)!.state).toEqual({ _tag: 'Running' });
        expect(game(app)!.model.at).toBe(bitten - REWIND);
        expect(head(app)).toEqual({ x: 7, y: 6 });
      }),
    ));

  it('the keys going away pauses a running game; Space plays on', () =>
    timed(
      Effect.gen(function* () {
        const { app, press } = yield* playing();
        yield* press('away');
        expect(game(app)!.state).toEqual({ _tag: 'Paused' });
        yield* press('space');
        expect(game(app)!.state).toEqual({ _tag: 'Running' });
      }),
    ));

  it('the last bite: Space ends the game at once', () =>
    timed(
      Effect.gen(function* () {
        const { app, press } = yield* grown();
        for (const _ of [1, 2]) {
          yield* bite(press);
          yield* press('space');
          yield* ticks(1);
        }
        yield* bite(press);
        expect(game(app)!.state).toEqual({ _tag: 'Crashed' });
        yield* press('space');
        expect(app.snapshot.root.state).toMatchObject({ _tag: 'Over' });
      }),
    ));

  it('the entries played, saved as JSON, replay to the same Snapshot', () =>
    timed(
      Effect.gen(function* () {
        const { app, press, start, log } = yield* playing();
        yield* ticks(3);
        yield* press('down');
        yield* ticks(9);
        const saved: ReadonlyArray<Entry> = JSON.parse(JSON.stringify(log));
        expect(Snapshot.replay(StageLive, start, saved)).toEqual(app.snapshot);
      }),
    ));

  it('the same seed places the same food', () =>
    timed(
      Effect.gen(function* () {
        const foodOf = (seed: string) =>
          Effect.scoped(
            Effect.gen(function* () {
              const { app } = yield* playing(seed);
              return game(app)!.model.food;
            }),
          );
        expect(yield* foodOf('a')).toEqual(yield* foodOf('a'));
      }),
    ));
});
