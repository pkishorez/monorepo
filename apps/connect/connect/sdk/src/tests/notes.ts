import { Effect, Layer, Schema, Stream } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import {
  collection,
  defineAppContract,
  mutation,
  Refused,
  single,
} from '../app-contract/index.ts';
import { fakeConnect, fakeDisk } from '../fake/index.ts';
import {
  appHandlersLayer,
  changesAfter,
  defineAppServer,
} from '../server/index.ts';
import type { ChangeFeed } from '../server/index.ts';
import { appReplica } from '../ui/index.ts';
import { Note, notesTable } from './fixture.ts';

export const NotesContract = defineAppContract({
  Notes: collection({
    entity: Note,
    mcp: 'The notes in the book.',
    card: ({ text }) => ({ title: text, line: `${text.length} letters` }),
  }),
  Longest: single({
    input: { atLeast: Schema.Int },
    output: Schema.Struct({ text: Schema.String }),
    mcp: 'The longest note, of those with this many letters.',
  }),
  Count: single({
    output: Schema.Struct({ notes: Schema.Int }),
    live: true,
    mcp: 'How many notes there are.',
  }),
  AddNote: mutation({
    input: {
      noteId: Schema.String.pipe(
        Schema.withDecodingDefaultKey(Effect.sync(() => crypto.randomUUID())),
      ),
      text: Schema.String,
    },
    changes: Note,
    mcp: { does: 'change', description: 'Writes a note in the book.' },
  }),
  DeleteNote: mutation({
    input: { noteId: Schema.String },
    changes: Note,
    mcp: { does: 'delete', description: 'Tears a note out.' },
  }),
  WaitForEver: mutation({
    mcp: { does: 'change', description: 'Never answers.' },
  }),
});

const { notes } = notesTable.entities;

const BOOK = 'one';

const book = {
  page: (after: string | null) =>
    notes.query('byUpdate', {
      pk: { book: BOOK },
      '>': after === null ? null : { _u: after },
    }),
  notices: notes.subscribe({ book: BOOK }),
} satisfies ChangeFeed<typeof Note.Type, unknown, unknown>;

const refused = (error: unknown) => new Refused({ why: String(error) });

const written = changesAfter(book, null).pipe(
  Effect.map((all) =>
    all.filter(({ meta }) => !meta._d).map(({ value }) => value.text),
  ),
  Effect.mapError(refused),
);

export const notesServer = defineAppServer({
  contract: NotesContract,
  table: notesTable,
  handlers: appHandlersLayer(NotesContract, {
    Notes: {
      page: (after) => Effect.mapError(book.page(after), refused),
      notices: book.notices,
    },
    Longest: ({ atLeast }) =>
      Effect.flatMap(written, (texts) => {
        const [text] = texts
          .filter(({ length }) => length >= atLeast)
          .sort((a, b) => b.length - a.length);
        return text === undefined
          ? Effect.fail(new Refused({ why: 'No note is that long' }))
          : Effect.succeed({ text });
      }),
    Count: () =>
      Stream.concat(Stream.succeed(undefined), book.notices).pipe(
        Stream.mapEffect(() => written),
        Stream.map(({ length }) => ({ notes: length })),
      ),
    AddNote: ({ noteId, text }) =>
      text === ''
        ? Effect.fail(new Refused({ why: 'A note says something' }))
        : notes
            .insert({ noteId, text, book: BOOK })
            .pipe(Effect.mapError(refused)),
    DeleteNote: ({ noteId }) =>
      notes.delete({ book: BOOK, noteId }).pipe(Effect.mapError(refused)),
    WaitForEver: () => Effect.never,
  }),
  files: (path) => Effect.succeed(path),
});

export const notesApp = () => {
  const connect = fakeConnect({
    server: notesServer,
    disk: (computerId) =>
      fakeDisk({ '/data/films/one.mp4': `The film on ${computerId}` }),
  });
  return { world: FakeWorld.make(connect.fakes), sdk: connect.layer };
};

const app = appReplica(NotesContract);

export const Notes = app.collection('Notes');

export const Longest = app.single('Longest');

export const Count = app.single('Count', { persist: false });

export const AddNote = app.mutation('AddNote', {
  changes: Notes,
  optimistic: ({ noteId, text }, rows) =>
    rows.insert({ noteId, text, book: BOOK }),
});

export const DeleteNote = app.mutation('DeleteNote', {
  changes: Notes,
  optimistic: ({ noteId }, rows) => rows.delete(noteId),
});

export const WaitForEver = app.mutation('WaitForEver');

export const replicaLayer = Layer.mergeAll(
  Notes.layer,
  Longest.layer,
  Count.layer,
);
