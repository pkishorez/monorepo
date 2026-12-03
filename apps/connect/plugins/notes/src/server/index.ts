import { Context, Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { type Note, NotesPlugin } from '../plugin.ts';
import { notesTable } from './db/index.ts';
import { Notes } from './services/notes/contract/index.ts';
import { NotesReal } from './services/notes/real/index.ts';

const listed = ({ id, title, pinned, updatedAt }: Note) => ({
  id,
  title,
  pinned,
  updatedAt,
});

export default Plugin.server(
  NotesPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its notes');
    const table = yield* Plugin.table(notesTable);
    const services = yield* Layer.build(
      NotesReal.pipe(Layer.provide(Layer.succeedContext(table))),
    );
    const notes = Context.get(services, Notes);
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
          Effect.map(notes.list, (all) => ({ notes: all.map(listed) })),
        read_note: ({ id }) => notes.read(id),
        write_note: ({ title, body }) => notes.create(title, body),
        append_to_note: ({ id, text }) => notes.append(id, text),
      },
    };
  }),
);
