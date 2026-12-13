import { Effect } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';
import type { ItemsShape } from './shared/index.ts';

export const operations = {
  save: (self, { row, link }) =>
    Effect.gen(function* () {
      yield* self.until((held) => held.state._tag !== 'Recovering');
      yield* self.send({ _tag: 'Saved', row, link });
      const { model } = yield* self.until(
        (held) => held.model.links[link] !== undefined,
      );
      return model.links[link]!;
    }),
} satisfies OperationsOf<typeof ItemsShape>;
