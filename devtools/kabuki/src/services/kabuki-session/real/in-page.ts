import { Effect, Layer, Stream } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { KabukiSession } from '../contract/index.ts';
import type { LinkCalls } from '../contract/index.ts';
import { appCalls } from './app/calls.ts';
import { controlOf, fakesOf } from './fakes/fakes.ts';
import { withoutFlows } from './fakes/without.ts';
import { markOf } from './page/mark.ts';
import { pickOn } from './page/pick.ts';

const unlinked: LinkCalls = {
  link: () =>
    Stream.make({
      status: 'Off',
      name: null,
      devtools: null,
      url: null,
      reason: null,
    }),
  takeOver: () => Effect.void,
  rename: () => Effect.void,
  retry: () => Effect.void,
  dialAt: () => Effect.void,
};

const flowsOn = (app: AppRuntime, world: FakeWorld | undefined) =>
  world === undefined
    ? Effect.succeed(withoutFlows('This app runs no FakeWorld'))
    : Effect.gen(function* () {
        const [{ flowCalls }, { soundWakes }] = yield* Effect.promise(() =>
          Promise.all([
            import('./fakes/flows.ts'),
            import('./acting/sounds.ts'),
          ]),
        );
        yield* soundWakes;
        return flowCalls(app, world);
      });

export const inPage = (
  app: AppRuntime,
  world?: FakeWorld,
  link: LinkCalls = unlinked,
): Layer.Layer<KabukiSession> =>
  Layer.effect(KabukiSession)(
    Effect.map(flowsOn(app, world), (flows) => ({
      ...appCalls(app),

      mark: (asked) => markOf(app, asked),

      pick: () => pickOn(app),

      world: () => fakesOf(world),

      control: (asked) => controlOf(world, asked),

      ...flows,

      ...link,
    })),
  );
