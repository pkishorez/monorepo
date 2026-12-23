import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectServer } from '../../../services/connect-server/contract/index.ts';

export const checkWithCloud = Command.make('checkWithCloud', {
  args: {
    at: Schema.Array(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
  },
  run: ({ at }) =>
    Effect.flatMap(ConnectServer, ({ checkWithCloud }) =>
      Effect.forEach(at, (reach) => Effect.ignore(checkWithCloud(reach)), {
        concurrency: 'unbounded',
        discard: true,
      }),
    ),
});
