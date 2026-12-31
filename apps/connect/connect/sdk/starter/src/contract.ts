import { Effect, Schema } from 'effect';
import {
  collection,
  defineAppContract,
  mutation,
} from '@kestack/connect-sdk/contract';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const Note = EntityESchema.make('Note', 'noteId', {
  list: Schema.String,
  text: Schema.String,
}).build();

export const ALL = 'all';

export const AppContract = defineAppContract({
  Notes: collection({
    entity: Note,
    mcp: 'Every note kept on this Computer.',
    card: ({ text }) => ({ title: text, line: null }),
  }),
  AddNote: mutation({
    input: {
      noteId: Schema.String.pipe(
        Schema.withDecodingDefaultKey(Effect.sync(() => crypto.randomUUID())),
      ),
      text: Schema.String,
    },
    changes: Note,
    mcp: { does: 'change', description: 'Adds a note. Give only its text.' },
  }),
  DeleteNote: mutation({
    input: { noteId: Schema.String },
    changes: Note,
    mcp: { does: 'delete', description: 'Deletes a note for good.' },
  }),
});
