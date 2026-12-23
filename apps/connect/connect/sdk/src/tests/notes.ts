import { Effect, Schema, Stream } from 'effect';
import { Rpc } from 'effect/rpc';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Replica } from '@kestack/replica-toolkit';
import { stdEntity } from '@kestack/replica-toolkit/std-toolkit';
import { defineAppContract, Refused } from '../app-contract/index.ts';
import { fakeConnect, fakeDisk } from '../fake/index.ts';
import { changesAfter, defineAppServer, liveChanges } from '../server/index.ts';
import type { ChangeFeed } from '../server/index.ts';
import { appServer } from '../ui/index.ts';
import { Note, notesTable } from './fixture.ts';

const After = { after: Schema.NullOr(Schema.String) };

const Notes = defineAppContract(
  Rpc.make('NotesAfter', {
    payload: After,
    success: Schema.Array(Note.entity),
    error: Refused,
  }),
  Rpc.make('LiveNotes', {
    payload: After,
    success: Schema.Array(Note.entity),
    error: Refused,
    stream: true,
  }),
  Rpc.make('AddNote', {
    payload: { noteId: Schema.String, text: Schema.String },
    success: Note.entity,
    error: Refused,
  }),
  Rpc.make('WaitForEver', { error: Refused }),
);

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

const server = defineAppServer({
  contract: Notes,
  table: notesTable,
  handlers: Notes.toLayer({
    NotesAfter: ({ after }) =>
      changesAfter(book, after).pipe(Effect.mapError(refused)),
    LiveNotes: ({ after }) =>
      liveChanges(book, after).pipe(Stream.mapError(refused)),
    AddNote: ({ noteId, text }) =>
      notes.insert({ noteId, text, book: BOOK }).pipe(Effect.mapError(refused)),
    WaitForEver: () => Effect.never,
  }),
  files: (path) => Effect.succeed(path),
});

export const notesApp = () => {
  const connect = fakeConnect({
    server,
    disk: (computerId) =>
      fakeDisk({ '/data/films/one.mp4': `The film on ${computerId}` }),
  });
  return { world: FakeWorld.make(connect.fakes), sdk: connect.layer };
};

export const notesServer = appServer(Notes);

export const NoteRows = Replica.collection('notes', {
  ...stdEntity(Note),
  ...notesServer.rows({
    after: (from, after) => from.NotesAfter({ after }),
    live: (from, after) => from.LiveNotes({ after }),
  }),
});

export const NoteList = Replica.query('NoteList', {
  requires: { notes: NoteRows },
  args: Schema.Struct({ computerId: Schema.String }),
  query:
    ({ computerId }, { notes: rows }) =>
    (q) =>
      q.from({ note: rows.at({ computerId }) }),
});
