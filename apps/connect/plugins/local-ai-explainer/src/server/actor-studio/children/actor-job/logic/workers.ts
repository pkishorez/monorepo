import type { WorkersOf } from '@kestack/kabuki/types';
import { Effect } from 'effect';
import { Studio } from '../../../../services/studio/contract/index.ts';
import type { JobShape } from './shared/index.ts';
export const workers: WorkersOf<typeof JobShape> = {
  produce: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        yield* (yield* Studio).work(model.id);
        yield* self.send({ _tag: 'Settled' });
      }),
  },
};
