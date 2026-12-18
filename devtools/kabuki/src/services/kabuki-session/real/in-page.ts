import { Effect, Layer } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { KabukiSession } from '../contract/index.ts';
import { actionsOf } from './actions.ts';
import { controlOf, fakesOf } from './fakes.ts';
import { historyOf } from './history.ts';
import { linkOf } from './link.ts';
import { lookAt } from './look.ts';
import { markOf } from './mark.ts';
import { outlineOf } from './outline.ts';
import { recorderOf } from './recorder/index.ts';
import { sendTo } from './send.ts';
import { stepAt } from './step.ts';
import { playOf, storiesOf } from './stories.ts';

export const inPage = (
  app: AppRuntime,
  world?: FakeWorld,
): Layer.Layer<KabukiSession> => {
  recorderOf(app);
  return Layer.succeed(KabukiSession)({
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

    link: () => linkOf(app).changes,

    stories: () => storiesOf(world),

    play: (asked) => playOf(app, world, asked),
  });
};
