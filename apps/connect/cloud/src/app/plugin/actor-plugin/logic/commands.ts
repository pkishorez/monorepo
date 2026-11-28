import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Account } from '../../../capabilities/account/contract/index.ts';

export const turnOn = Command.make('turnOn', {
  args: Schema.Struct({ computer: Schema.String, plugin: Schema.String }),
  run: ({ computer, plugin }) =>
    Effect.flatMap(Account, (account) =>
      account.toggle({ computer, plugin, enabled: true }),
    ).pipe(Effect.as({ _tag: 'Asked' as const })),
});
