import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Account } from '../../../capabilities/account/contract/index.ts';

export const clear = Command.make('clear', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(Account, ({ clear }) => clear).pipe(
      Effect.as({ _tag: 'Cleared' as const }),
    ),
});
