import { Effect } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';
import { queued } from '../../../actions.ts';
import type { DirectorShape } from './shared/index.ts';

export const operations = {
  create: (self, { id, request }) =>
    Effect.gen(function* () {
      yield* self.until((held) => held.state._tag !== 'Recovering');
      yield* self.send({ _tag: 'Created', row: queued(id, request) });
      const { model } = yield* self.until((held) =>
        held.model.ids.includes(id),
      );
      return model.seeds[id]!.row;
    }),
  note: (self, { entry }) =>
    Effect.gen(function* () {
      yield* self.send({ _tag: 'Logged', entry });
      yield* self.until((held) =>
        held.model.entries.some(
          (each) =>
            each.id === entry.id &&
            each.at === entry.at &&
            each.detail === entry.detail,
        ),
      );
      return entry;
    }),
} satisfies OperationsOf<typeof DirectorShape>;
