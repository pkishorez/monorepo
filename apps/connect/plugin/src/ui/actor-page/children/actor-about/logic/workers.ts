import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Here } from '../../../../services/here/contract/index.js';
import type { AboutShape } from './shared/index.js';

export const workers: WorkersOf<typeof AboutShape> = {
  persisted: {
    run: (self) =>
      Effect.gen(function* () {
        const here = yield* Here;
        const persisted = yield* here.persisted;
        yield* self.send({ _tag: 'PersistedKnown', persisted });
      }),
  },
};
