import { Effect, Layer } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/react/types';
import { KabukiSession } from '../contract/index.ts';
import { controlOf, fakesOf } from './fakes.ts';
import { historyOf } from './history.ts';
import { lookAt } from './look.ts';
import { recorderOf } from './recorder/index.ts';
import { runtimeOf, stepNotFound } from './running.ts';
import { sendTo } from './send.ts';
import { stepAt } from './step.ts';
import { playOf, storiesOf } from './stories.ts';

export const inPage = (
  app: AppRuntime,
  world?: FakeWorld,
): Layer.Layer<KabukiSession> => {
  const recorder = recorderOf(app);
  return Layer.succeed(KabukiSession)({
    history: (asked) => historyOf(app, asked),

    step: (asked) => stepAt(app, asked),

    look: (asked) => lookAt(app, asked),

    preview: ({ at }) =>
      Effect.gen(function* () {
        yield* runtimeOf(app);
        if (at === null) return recorder.toHead();
        if (at === 'start') return recorder.seek(null);
        if (!recorder.entry(at)) return yield* stepNotFound(recorder, at);
        recorder.seek(at);
      }),

    fork: ({ from }) =>
      Effect.gen(function* () {
        yield* runtimeOf(app);
        if (from === 'start') return recorder.fork(null);
        if (!recorder.entry(from)) return yield* stepNotFound(recorder, from);
        recorder.fork(from);
      }),

    send: (asked) => sendTo(app, asked),

    world: () => fakesOf(world),

    control: (asked) => controlOf(world, asked),

    stories: () => storiesOf(world),

    play: (asked) => playOf(app, world, asked),
  });
};
