import { Effect } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { openNotes, notesTable } from './notes/index.ts';
import { NotesPlugin } from './plugin.ts';

export default Plugin.server(
  NotesPlugin,
  Effect.gen(function* () {
    yield* Plugin.starting('opening its notes');
    const table = yield* Plugin.table(notesTable);
    const notes = yield* openNotes.pipe(Effect.provideContext(table));
    return {
      api: {
        Watch: () => notes.watch,
        Create: ({ title }) => notes.create(title),
        Save: ({ id, title, body, version }) =>
          notes.save(id, title, body, version),
        Pin: ({ id, pinned }) => notes.pin(id, pinned),
        Remove: ({ id }) => notes.remove(id),
      },
      tools: {
        list_notes: () =>
          Effect.map(notes.list, (all) => ({
            notes: all.map(({ id, title, pinned, updatedAt }) => ({
              id,
              title,
              pinned,
              updatedAt,
            })),
          })),
        read_note: ({ id }) => notes.read(id),
        write_note: ({ title, body }) => notes.create(title, body),
        append_to_note: ({ id, text }) => notes.append(id, text),
      },
    };
  }),
);
