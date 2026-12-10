import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Pages } from '../../../../../../services/pages/contract/index.ts';
import type { PluginTabShape } from './shared/index.ts';

export const findingWorkers: WorkersOf<typeof PluginTabShape, 'Finding'> = {
  find: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const url = yield* Effect.flatMap(Pages, (pages) =>
          pages.url(model.plugin),
        );
        yield* self.send({ _tag: 'Found', url });
      }),
  },
};
