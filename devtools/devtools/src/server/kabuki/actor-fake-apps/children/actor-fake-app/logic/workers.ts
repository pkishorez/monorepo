import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';

import { FakeBuilds } from '../../../../services/fake-builds/contract/index.js';
import type { FakeAppShape } from './shared/index.js';

export const workers: WorkersOf<typeof FakeAppShape> = {
  keepFiles: {
    run: (self) =>
      Effect.gen(function* () {
        const builds = yield* FakeBuilds;
        const { model } = yield* self.get;
        yield* Effect.never.pipe(Effect.ensuring(builds.discard(model.files)));
      }),
  },
};
