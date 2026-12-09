import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Computers } from '../../../../services/computers/contract/index.ts';
import { Tabs } from '../../../../services/tabs/contract/index.ts';
import { Change } from './shared/index.ts';

export const change = Command.make('change', {
  args: Schema.Struct({
    account: Schema.String,
    id: Schema.String,
    change: Change,
  }),
  run: ({ account, id, change: chosen }) =>
    Effect.flatMap(Computers, (computers) =>
      computers.change(account, chosen),
    ).pipe(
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

export const keepTab = Command.make('keepTab', {
  args: Schema.Struct({ account: Schema.String, tab: Schema.String }),
  run: ({ account, tab }) =>
    Effect.flatMap(Tabs, (tabs) => tabs.keep(account, tab)),
});
