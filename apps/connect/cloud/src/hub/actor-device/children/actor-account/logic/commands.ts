import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Tabs } from '../../../../services/tabs/contract/index.ts';

export const keepTab = Command.make('keepTab', {
  args: Schema.Struct({ account: Schema.String, tab: Schema.String }),
  run: ({ account, tab }) =>
    Effect.flatMap(Tabs, (tabs) => tabs.keep(account, tab)),
});
