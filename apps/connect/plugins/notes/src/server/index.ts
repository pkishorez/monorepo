import { Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { Runtime } from '@kestack/kabuki';
import { NotesPlugin } from '../contract/index.ts';
import { Notes } from './actor-notes/index.ts';
import { notesTable } from './db/index.ts';

export default Plugin.server(
  NotesPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its notes');
    const table = yield* Plugin.table(notesTable);
    const { root } = yield* Runtime.scoped(Notes, {
      layer: Layer.succeedContext(table),
    });
    const notes = root.operations;
    return {
      api: {
        Watch: () => Plugin.answer(notes.watch()),
        Create: ({ title }) => Plugin.answer(notes.create({ title })),
        Save: (saved) => Plugin.answer(notes.save(saved)),
        Pin: (pinned) => Plugin.answer(notes.pin(pinned)),
        Remove: (removed) => Plugin.answer(notes.remove(removed)),
      },
      tools: {
        list_notes: () => Plugin.answer(notes.list()),
        read_note: (read) => Plugin.answer(notes.read(read)),
        write_note: (written) => Plugin.answer(notes.create(written)),
        append_to_note: (appended) => Plugin.answer(notes.append(appended)),
      },
    };
  }),
);
