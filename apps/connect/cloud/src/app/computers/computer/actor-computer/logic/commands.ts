import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { InstanceChange } from '../../../../logic/shared/index.ts';

export const change = Command.make('change', {
  args: Schema.Struct({ computer: Schema.String, change: InstanceChange }),
  run: (asked) =>
    Effect.flatMap(Account, (account) => account.change(asked)).pipe(
      Effect.as({ _tag: 'Asked' as const }),
    ),
});
