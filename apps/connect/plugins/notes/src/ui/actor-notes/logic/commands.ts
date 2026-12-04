import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { NotesPlugin } from '@kestack/connect-plugin-notes/api';

export const pin = Command.make('pin', {
  args: Schema.Struct({ id: Schema.String, pinned: Schema.Boolean }),
  run: ({ id, pinned }) =>
    Effect.flatMap(PluginUi.api(NotesPlugin), (api) =>
      Effect.ignore(api.Pin({ id, pinned })),
    ),
});
