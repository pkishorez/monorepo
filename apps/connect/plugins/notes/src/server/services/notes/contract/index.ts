import { Context, type Effect, type Stream } from 'effect';
import type { Note, NoteChanged, NoteNotFound } from '../../../../plugin.ts';

export class Notes extends Context.Service<Notes, NotesService>()(
  'Notes/server/Notes',
) {}

export interface NotesService {
  readonly list: Effect.Effect<ReadonlyArray<Note>>;
  readonly watch: Stream.Stream<ReadonlyArray<Note>>;
  readonly read: (id: string) => Effect.Effect<Note, NoteNotFound>;
  readonly create: (title: string, body?: string) => Effect.Effect<Note>;
  readonly save: (
    id: string,
    title: string,
    body: string,
    version: number,
  ) => Effect.Effect<Note, NoteNotFound | NoteChanged>;
  readonly append: (
    id: string,
    text: string,
  ) => Effect.Effect<Note, NoteNotFound>;
  readonly pin: (
    id: string,
    pinned: boolean,
  ) => Effect.Effect<Note, NoteNotFound>;
  readonly remove: (id: string) => Effect.Effect<void, NoteNotFound>;
}
