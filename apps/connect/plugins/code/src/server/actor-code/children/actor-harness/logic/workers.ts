import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Harnesses } from '../../../../services/harnesses/contract/index.ts';
import type { HarnessShape } from './shared/index.ts';

export const workers: WorkersOf<typeof HarnessShape> = {
  check: {
    each: ({ props }) => [`${props.round}`],
    run: (self, round) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const { found, models } = yield* (yield* Harnesses).found(
          model.harness,
        );
        yield* self.send({
          _tag: 'Checked',
          round: Number(round),
          found,
          models: [...models],
        });
      }),
  },
};
