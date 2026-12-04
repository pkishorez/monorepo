import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { NotesPlugin } from '@kestack/connect-plugin-notes/api';
import { titleOf } from '../../../logic/shared/index.ts';
import { SaveArgs } from './shared/index.ts';

export const save = Command.make('save', {
  args: SaveArgs,
  run: ({ id, title, body, version, edits }) =>
    Effect.gen(function* () {
      const api = yield* PluginUi.api(NotesPlugin);
      const saved = yield* Effect.result(
        api.Save({ id, title, body, version }),
      );
      const outcome =
        saved._tag === 'Success'
          ? { _tag: 'Saved' as const, version: saved.success.version }
          : saved.failure._tag === 'NoteChanged'
            ? { _tag: 'Changed' as const, note: saved.failure.note }
            : { _tag: 'Failed' as const };
      return { _tag: 'SaveEnded' as const, edits, outcome };
    }),
});

export const copy = Command.make('copy', {
  args: Schema.Struct({ text: Schema.String }),
  run: ({ text }) =>
    Effect.gen(function* () {
      const host = yield* ConnectUiHost;
      yield* host.copy(text);
      yield* host.toast('Copied the note', 'success');
    }),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ id: Schema.String, title: Schema.String }),
  run: ({ id, title }) =>
    Effect.gen(function* () {
      const host = yield* ConnectUiHost;
      const sure = yield* host.confirm({
        title: `Delete “${titleOf({ title })}”?`,
        body: 'It is deleted from this Computer, for every device.',
        confirm: 'Delete',
        destructive: true,
      });
      if (!sure) return;
      const api = yield* PluginUi.api(NotesPlugin);
      yield* Effect.ignore(api.Remove({ id }));
      return { _tag: 'Deleted' as const };
    }),
});
