import { Effect, Layer, Stream } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { KabukiSession } from '../contract/index.ts';
import { session } from '../fake/index.ts';
import { inPage } from '../real/index.ts';
import { running } from './diary.ts';
import { Lamp, lampWorld } from './lamp.ts';

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  });
});

afterEach(() => vi.unstubAllGlobals());

const lamp = Layer.unwrap(
  Effect.gen(function* () {
    const world = lampWorld();
    const { app } = yield* running(Lamp, world.layer);
    return inPage(app, world);
  }),
);

const keepsTheContract = (layer: Layer.Layer<KabukiSession>) => {
  it('keeps whether flows are heard, and starts silent', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { flowSound, setFlowSound } = yield* KabukiSession;
        expect(yield* flowSound()).toBe(false);
        yield* setFlowSound({ isOn: true });
        expect(yield* flowSound()).toBe(true);
        yield* setFlowSound({ isOn: false });
        expect(yield* flowSound()).toBe(false);
      }).pipe(Effect.provide(layer)),
    ));

  it('plays a flow it lists step by step to its report, and refuses one it does not know', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { flows, playFlow } = yield* KabukiSession;
        const { story } = (yield* flows()).flows.find(
          ({ kind }) => kind === 'flow',
        )!;
        const news = [
          ...(yield* Stream.runCollect(playFlow({ story, speed: 'instant' }))),
        ];
        const reached = news.flatMap((one) =>
          one._tag === 'At' ? [one.at.step] : [],
        );
        expect([...new Set(reached)]).toEqual(story.map((_, step) => step));
        expect(news.at(-1)).toMatchObject({
          _tag: 'Ended',
          report: { ok: true, failure: null },
        });
        const refused = yield* Effect.flip(
          Stream.runDrain(playFlow({ story: ['no-such'], speed: 'instant' })),
        );
        expect(refused).toMatchObject({ _tag: 'FlowRefused' });
      }).pipe(Effect.provide(layer)),
    ));

  it('stands still in each state of a component, from the one asked for, until given a speed', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { flows, playFlow, setFlowSpeed } = yield* KabukiSession;
        const { story, states = [] } = (yield* flows()).flows.find(
          ({ kind }) => kind === 'states',
        )!;
        const stops = states.map(({ step }) => step).slice(1);
        const news = yield* playFlow({
          story,
          speed: 1,
          from: stops[0]! + 1,
          stops,
        }).pipe(
          Stream.tap((one) =>
            one._tag === 'At' && one.at.isStill
              ? setFlowSpeed({ speed: 20 })
              : Effect.void,
          ),
          Stream.filter(
            (one) =>
              one._tag === 'Ended' ||
              (one._tag === 'At' && one.at.isStill === true),
          ),
          Stream.runCollect,
        );
        expect(
          [...news].map((one) => (one._tag === 'At' ? one.at.step : one._tag)),
        ).toEqual([...stops, 'Ended']);
      }).pipe(Effect.provide(layer)),
    ));
};

describe('the Fake', () => keepsTheContract(FakeWorld.make([session]).layer));

describe('an app in this page', () => keepsTheContract(lamp));
