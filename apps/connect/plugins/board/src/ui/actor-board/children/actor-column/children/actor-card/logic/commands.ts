import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { BoardPlugin } from '@kestack/connect-plugin-board/api';
import { failedText } from '../../../../../logic/shared/index.ts';
import { CardArgs, shortened } from './shared/index.ts';

export const remove = Command.make('remove', {
  args: CardArgs,
  run: ({ id, title }) =>
    Effect.gen(function* () {
      const api = yield* PluginUi.api(BoardPlugin);
      const host = yield* ConnectUiHost;
      const sure = yield* host.confirm({
        title: `Delete “${shortened(title, 80)}”?`,
        body: 'The card is deleted from this board, on every device.',
        confirm: 'Delete card',
        destructive: true,
      });
      if (!sure) return;
      const exit = yield* Effect.exit(api.Remove({ id }));
      const failed = failedText(exit, 'Could not delete the card.');
      if (failed !== null) yield* host.toast(failed, 'error');
    }),
});
