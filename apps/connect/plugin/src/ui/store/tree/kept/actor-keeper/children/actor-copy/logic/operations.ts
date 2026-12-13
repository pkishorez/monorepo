import { Effect } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';
import { KeepFailed } from '../../../../shared/index.js';
import type { CopyShape } from './shared/index.js';

export const operations = {
  keep: (self, { title, path }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      yield* self.send({ _tag: 'KeepAsked', title, path });
      const settled = yield* self.until(
        (copy) =>
          copy.model.asks > model.asks && copy.state._tag !== 'Preparing',
      );
      if (settled.state._tag === 'Refused')
        return yield* new KeepFailed({ why: settled.state.why });
    }),
} satisfies OperationsOf<typeof CopyShape>;
