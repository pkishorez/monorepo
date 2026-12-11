import { Effect, Stream } from 'effect';
import { Offline } from '../../../services/offline/contract/index.ts';
import { init, ItemsOn, RowsShape, updates, workers } from './logic/index.ts';

export const Rows = RowsShape.build({
  init,
  on: updates,
  workers,
  data: {
    items: ItemsOn.follow(({ model }) => ({ computer: model.computer })),
    copies: {
      args: ({ model }) => ({ computer: model.computer }),
      read: ({ args, set }) =>
        Effect.flatMap(Offline, (offline) =>
          Stream.runForEach(offline.copies(args.computer), set),
        ),
    },
  },
});
