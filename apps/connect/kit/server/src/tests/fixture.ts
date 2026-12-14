import { Effect, Layer, Schema, Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Action, Plugin } from '@kestack/connect-plugin-contract';
import { Plugin as Server } from '../index.ts';

const NoteRecord = EntityESchema.make('Note', 'id', {
  book: Schema.String,
  text: Schema.String,
}).build();

const table = StdTable.define('notes').primary('pk', 'sk').build();

export const notesTable = StdTable.make(table, {
  notes: table
    .entity(NoteRecord)
    .primary({ pk: ['book'] })
    .build(),
});

const strayTable = StdTable.make(
  StdTable.define('stray').primary('pk', 'sk').build(),
  {},
);

export class Missing extends Schema.TaggedError<Missing>()('Missing', {
  id: Schema.String,
}) {}

const Note = Schema.Struct({ id: Schema.String, text: Schema.String });

export const NotesPlugin = Plugin.define({
  name: 'notes',
  title: 'Notes',
  about: 'Notes kept on each Computer.',
  minCli: '0.0.0',
  tables: [notesTable],
  actions: [
    Action.mutation('add_note', {
      about: 'Adds a note.',
      input: { text: Schema.String },
      output: Note,
      risk: 'safe',
    }),
    Action.query('get_note', {
      about: 'Reads one note.',
      input: Schema.Struct({ id: Schema.String }),
      output: Note,
      error: Missing,
    }),
    Action.query('count', { for: 'rpc', output: Schema.Number }),
    Action.mutation('forget_all', {
      about: 'Forgets every note.',
      for: 'mcp',
      output: Schema.Struct({ forgotten: Schema.Number }),
      risk: 'danger',
    }),
    Action.mutation('keep_file', {
      for: 'rpc',
      risk: 'safe',
      input: { path: Schema.String, text: Schema.String },
      output: Schema.String,
    }),
    Action.query('stray', { for: 'rpc', output: Schema.String }),
    Action.query('who', { for: 'rpc', output: Schema.String }),
    Action.stream('ticks', {
      input: { from: Schema.Number },
      output: Schema.Number,
    }),
  ],
});

const BOOK = 'book';

export const notesServer = Server.server(NotesPlugin, {
  layer: Layer.effectDiscard(Server.status('Opening its notes')),
  handlers: {
    add_note: ({ text }) =>
      Effect.map(
        Effect.orDie(
          notesTable.entities.notes.insert({
            id: crypto.randomUUID(),
            book: BOOK,
            text,
          }),
        ),
        ({ value }) => ({ id: value.id, text: value.text }),
      ),
    get_note: ({ id }) =>
      Effect.flatMap(
        Effect.orDie(notesTable.entities.notes.get({ book: BOOK, id })),
        (found) =>
          found === null
            ? Effect.fail(new Missing({ id }))
            : Effect.succeed({ id: found.value.id, text: found.value.text }),
      ),
    count: () =>
      Effect.map(
        Effect.orDie(
          notesTable.entities.notes.query('primary', {
            pk: { book: BOOK },
            '>=': null,
          }),
        ),
        ({ items }) => items.length,
      ),
    forget_all: () => Effect.succeed({ forgotten: 0 }),
    keep_file: ({ path, text }) =>
      Effect.gen(function* () {
        const files = yield* Server.files;
        yield* Effect.orDie(files.write(path, new TextEncoder().encode(text)));
        return files.url(path);
      }),
    stray: () =>
      Effect.match(Server.table(strayTable), {
        onFailure: (refused) => refused.why,
        onSuccess: () => 'opened',
      }),
    who: () => Effect.map(Server.caller, (caller) => caller._tag),
    ticks: ({ from }) => Stream.make(from, from + 1, from + 2),
  },
});
