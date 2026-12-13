import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../../services/cloud/contract/index.ts';

export const reorder = Command.make('reorder', {
  args: Schema.Struct({
    account: Schema.String,
    computers: Schema.Array(Schema.String),
  }),
  run: ({ account, computers }) =>
    Effect.flatMap(Cloud, (cloud) =>
      cloud.change(account, { _tag: 'Reorder', computers }),
    ).pipe(
      Effect.as({ _tag: 'ReorderEnded' as const, computers, reason: null }),
      Effect.catch((refused) =>
        Effect.succeed({
          _tag: 'ReorderEnded' as const,
          computers,
          reason: refused.reason,
        }),
      ),
    ),
});
