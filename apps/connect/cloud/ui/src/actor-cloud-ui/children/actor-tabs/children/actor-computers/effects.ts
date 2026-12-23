import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';

export const tellToCheck = Command.make('tellToCheck', {
  args: Schema.Struct({
    computers: Schema.Array(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
  }),
  run: ({ computers }) =>
    Effect.flatMap(ConnectServer, ({ checkWithCloud }) =>
      Effect.forEach(computers, (at) => Effect.ignore(checkWithCloud(at)), {
        concurrency: 'unbounded',
        discard: true,
      }),
    ),
});
