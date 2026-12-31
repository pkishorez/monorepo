import { Effect, Layer, Stream } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { KabukiSession } from '../contract/index.ts';
import type { LinkCalls } from '../contract/index.ts';
import { appCalls } from './app/calls.ts';
import { controlOf, fakesOf } from './fakes/fakes.ts';
import { soundWakes } from './acting/sounds.ts';
import { flowCalls } from './fakes/flows.ts';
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

export const inPage = (
  app: AppRuntime,
  world?: FakeWorld,
  link: LinkCalls = unlinked,
): Layer.Layer<KabukiSession> =>
  Layer.merge(
    world === undefined ? Layer.empty : Layer.effectDiscard(soundWakes),
    Layer.succeed(KabukiSession)({
      ...appCalls(app),

      mark: (asked) => markOf(app, asked),

      pick: () => pickOn(app),

      world: () => fakesOf(world),

      control: (asked) => controlOf(world, asked),

      ...flowCalls(app, world),

      ...link,
    }),
  );
