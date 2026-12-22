import { Effect, Layer, Stream } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { KabukiSession } from '../contract/index.ts';
import type { LinkCalls } from '../contract/index.ts';
import { actionsOf } from './app/now/actions.ts';
import { evaluateIn } from './page/evaluate.ts';
import { controlOf, fakesOf } from './fakes/fakes.ts';
import { historyOf } from './app/time/history.ts';
import { lookAt } from './app/now/look.ts';
import { markOf } from './page/mark.ts';
import { outlineOf } from './app/now/outline.ts';
import { pickOn } from './page/pick.ts';
import { sendTo } from './app/now/send.ts';
import { stepAt } from './app/time/step.ts';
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
    history: (asked) => historyOf(app, asked),

    step: (asked) => stepAt(app, asked),

    look: (asked) => lookAt(app, asked),

    outline: () => outlineOf(app),

    actions: (asked) => actionsOf(app, asked),

    mark: (asked) => markOf(app, asked),

    send: (asked) => sendTo(app, asked),

    world: () => fakesOf(world),

    control: (asked) => controlOf(world, asked),

    startOver: () => Effect.promise(() => app.reopen()).pipe(Effect.asVoid),

    scenes: () => scenesOf(world),

    play: (asked) => playOf(app, world, asked),

    evaluate: evaluateIn,

    pick: () => pickOn(app),

    ...link,
  });
