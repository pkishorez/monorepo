import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';

import { sizes } from '../../../../../rpc/contract/index.js';
import { FakeBuilds } from '../../../../services/fake-builds/contract/index.js';
import { Shots } from '../../../../services/shots/contract/index.js';
import type { FakeAppShape } from './shared/index.js';
import { takeAndKeep } from './take.js';

export const workers: WorkersOf<typeof FakeAppShape> = {
  keepFiles: {
    run: (self) =>
      Effect.gen(function* () {
        const builds = yield* FakeBuilds;
        const { model } = yield* self.get;
        yield* Effect.never.pipe(Effect.ensuring(builds.discard(model.files)));
      }),
  },
  listStories: {
    run: (self) =>
      Effect.gen(function* () {
        const shots = yield* Shots;
        const { model } = yield* self.get;
        const stories = yield* shots.stories({ url: model.app.url });
        yield* self.send(
          stories.length === 0
            ? {
                _tag: 'NotListed',
                reason: 'The app has no Stories: it must run in fake mode.',
              }
            : { _tag: 'Listed', stories, sizes: [], all: true },
        );
      }).pipe(
        Effect.catch(({ message }) =>
          self.send({ _tag: 'NotListed', reason: message }),
        ),
        Effect.catchDefect((defect) =>
          self.send({
            _tag: 'NotListed',
            reason: `DevTools broke while finding its Stories: ${defect}`,
          }),
        ),
      ),
  },
};

export const takingWorkers: WorkersOf<typeof FakeAppShape, 'Taking'> = {
  take: {
    run: (self) =>
      Effect.gen(function* () {
        const { state } = yield* self.get;
        const refused = yield* takeAndKeep(self, {
          sizes,
          story: state.story ?? undefined,
          alone: state.alone,
        }).pipe(
          Stream.runDrain,
          Effect.as(null),
          Effect.catch(({ message }) => Effect.succeed(message)),
          Effect.catchDefect((defect) =>
            Effect.succeed(`DevTools broke while taking them: ${defect}`),
          ),
        );
        yield* self.send({ _tag: 'Ended', refused });
      }),
  },
};
