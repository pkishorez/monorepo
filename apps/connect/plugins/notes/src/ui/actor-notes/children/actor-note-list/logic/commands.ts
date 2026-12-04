import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { NotesPlugin } from '@kestack/connect-plugin-notes/api';

export const create = Command.make('create', {
  run: () =>
    Effect.gen(function* () {
      const api = yield* PluginUi.api(NotesPlugin);
      const made = yield* Effect.result(api.Create({ title: '' }));
      if (made._tag === 'Success')
        return { _tag: 'CreateEnded' as const, id: made.success.id };
      const host = yield* ConnectUiHost;
      yield* host.toast('Could not make a note', 'error');
      return { _tag: 'CreateEnded' as const, id: null };
    }),
});
