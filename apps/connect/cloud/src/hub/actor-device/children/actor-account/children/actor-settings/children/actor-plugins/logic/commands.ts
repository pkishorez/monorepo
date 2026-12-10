import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Cloud } from '../../../../../../../../services/cloud/contract/index.ts';
import { Change } from '../../../../../logic/shared/index.ts';

export const change = Command.make('change', {
  args: Schema.Struct({
    account: Schema.String,
    id: Schema.String,
    change: Change,
  }),
  run: ({ account, id, change: chosen }) =>
    Effect.flatMap(Cloud, (cloud) => cloud.change(account, chosen)).pipe(
      Effect.as({ _tag: 'ChangeEnded' as const, id, reason: null }),
      Effect.catch((refused) =>
        Effect.succeed({
          _tag: 'ChangeEnded' as const,
          id,
          reason: refused.reason,
        }),
      ),
    ),
});

export const add = Command.make('add', {
  args: Schema.Struct({ account: Schema.String, source: Schema.String }),
  run: ({ account, source }) =>
    Effect.flatMap(Cloud, (cloud) => cloud.add(account, source)).pipe(
      Effect.as({ _tag: 'AddEnded' as const, reason: null }),
      Effect.catch((refused) =>
        Effect.succeed({ _tag: 'AddEnded' as const, reason: refused.reason }),
      ),
    ),
});
