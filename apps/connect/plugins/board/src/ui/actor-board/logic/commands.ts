import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { BoardPlugin } from '@kestack/connect-plugin-board/api';
import { failedText, Moving } from './shared/index.ts';

export const rename = Command.make('rename', {
  args: Schema.Struct({ id: Schema.String, title: Schema.String }),
  run: ({ id, title }) =>
    Effect.gen(function* () {
      const api = yield* PluginUi.api(BoardPlugin);
      const host = yield* ConnectUiHost;
      const exit = yield* Effect.exit(api.Rename({ id, title }));
      const failed = failedText(exit, 'Could not rename the card.');
      if (failed !== null) yield* host.toast(failed, 'error');
      return { _tag: 'RenameEnded' as const, id };
    }),
});

export const move = Command.make('move', {
  args: Moving,
  run: ({ at, ...wanted }) =>
    Effect.gen(function* () {
      const api = yield* PluginUi.api(BoardPlugin);
      const host = yield* ConnectUiHost;
      const exit = yield* Effect.exit(api.Move(wanted));
      const failed = failedText(exit, 'Could not move the card.');
      if (failed !== null) yield* host.toast(failed, 'error');
      return { _tag: 'MoveEnded' as const, at };
    }),
});
