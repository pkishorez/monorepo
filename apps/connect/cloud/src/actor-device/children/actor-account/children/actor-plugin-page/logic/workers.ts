import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Pages } from '../../../../../../services/pages/contract/index.ts';
import type { PluginPageShape } from './shared/index.ts';

export const findingWorkers: WorkersOf<typeof PluginPageShape, 'Finding'> = {
  find: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const url = yield* Effect.flatMap(Pages, (pages) => pages.url(model));
        yield* self.send({ _tag: 'Found', url });
      }),
  },
};
