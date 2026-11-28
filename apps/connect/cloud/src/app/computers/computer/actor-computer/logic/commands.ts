import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Account } from '../../../../capabilities/account/contract/index.ts';

export const toggle = Command.make('toggle', {
  args: Schema.Struct({
    computer: Schema.String,
    plugin: Schema.String,
    enabled: Schema.Boolean,
  }),
  run: (choice) =>
    Effect.flatMap(Account, (account) => account.toggle(choice)).pipe(
      Effect.as({ _tag: 'Asked' as const }),
    ),
});
