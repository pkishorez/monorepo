import { Effect, Layer, Stream } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { KabukiSession } from '../contract/index.ts';
import type { LinkCalls } from '../contract/index.ts';
import { appCalls } from './app/calls.ts';
import { controlOf, fakesOf } from './fakes/fakes.ts';
import { flowCalls } from './fakes/flows.ts';
import { moveOf, movesOf } from './fakes/moves.ts';
import { markOf } from './page/mark.ts';
import { pickOn } from './page/pick.ts';
import { playOf, scenesOf } from './fakes/scenes.ts';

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
  Layer.succeed(KabukiSession)({
    ...appCalls(app),

    mark: (asked) => markOf(app, asked),

    pick: () => pickOn(app),

    world: () => fakesOf(world),

    moves: () => movesOf(app, world),

    move: (asked) => moveOf(app, world, asked),

    control: (asked) => controlOf(world, asked),

    scenes: () => scenesOf(world),

    play: (asked) => playOf(app, world, asked),

    ...flowCalls(app, world),

    ...link,
  });
