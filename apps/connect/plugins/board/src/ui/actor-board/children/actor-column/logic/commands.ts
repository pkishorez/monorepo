import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { BoardPlugin } from '@kestack/connect-plugin-board/api';
import { failedText } from '../../../logic/shared/index.ts';
import { AddArgs } from './shared/index.ts';

export const add = Command.make('add', {
  args: AddArgs,
  run: ({ column, title }) =>
    Effect.gen(function* () {
      const api = yield* PluginUi.api(BoardPlugin);
      const host = yield* ConnectUiHost;
      const exit = yield* Effect.exit(api.Add({ title, column }));
      const failed = failedText(exit, 'Could not add the card.');
      if (failed !== null) yield* host.toast(failed, 'error');
      return { _tag: 'AddEnded' as const, title, added: failed === null };
    }),
});
