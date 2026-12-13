import type { WorkersOf } from '@kestack/kabuki/types';
import { Effect } from 'effect';
import { Studio } from '../../services/studio/contract/index.ts';
import type { StudioShape } from './shared/index.ts';
export const prepare: WorkersOf<typeof StudioShape, 'Preparing'> = {
  start: {
    run: (self) =>
      Effect.gen(function* () {
        yield* (yield* Studio).setup;
        yield* self.send({ _tag: 'Prepared' });
      }),
  },
};
export const wait: WorkersOf<typeof StudioShape, 'Waiting'> = {
  pick: {
    run: (self) =>
      Effect.gen(function* () {
        const id = yield* (yield* Studio).next;
        yield* self.send({ _tag: 'Picked', id });
      }),
  },
};
