import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Account } from '../../../capabilities/account/contract/index.ts';
import { DEFAULT_INSTANCE } from '../../../logic/shared/index.ts';

export const turnOn = Command.make('turnOn', {
  args: Schema.Struct({ computer: Schema.String, plugin: Schema.String }),
  run: ({ computer, plugin }) =>
    Effect.flatMap(Account, (account) =>
      account.change({
        computer,
        change: {
          _tag: 'Add',
          plugin,
          name: DEFAULT_INSTANCE,
          runner: 'process',
        },
      }),
    ).pipe(Effect.as({ _tag: 'Asked' as const })),
});
