import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { KabukiSession } from '../contract/index.ts';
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

const keepsTheContract = (layer: Layer.Layer<KabukiSession>) =>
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

describe('the Fake', () => keepsTheContract(FakeWorld.make([session]).layer));

describe('an app in this page', () => keepsTheContract(lamp));
