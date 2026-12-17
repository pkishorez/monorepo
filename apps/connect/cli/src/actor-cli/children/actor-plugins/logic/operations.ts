import { Effect } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';
import { type PluginsShape, switchedOf } from './shared/index.js';

export const operations = {
  update: (self) =>
    Effect.gen(function* () {
      const { model: before } = yield* self.until(
        ({ state }) => state._tag === 'Running',
      );
      yield* self.send({ _tag: 'UpdateAsked' });
      const { model: after } = yield* self.until(
        ({ model }) =>
          model.updatesAsked > before.updatesAsked && model.taking.length === 0,
      );
      return switchedOf(before, after);
    }),
} satisfies OperationsOf<typeof PluginsShape>;
