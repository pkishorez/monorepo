import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { Authz } from '@kestack/auth-toolkit';

export const Can = Authz.Permissions({
  Notes: { read: 'Read your notes', write: 'Write new notes' },
});

export const MCP_PATH = '/mcp';

export const Note = Schema.Struct({
  id: Schema.String,
  text: Schema.String,
  writtenAt: Schema.String,
});

export const NotesTools = Toolkit.make(
  Authz.thirdParty(Can.Notes.read)(
    Tool.make('read_notes', {
      description: 'Every note, the oldest first',
      success: Schema.Struct({ notes: Schema.Array(Note) }),
    }),
  ),
  Authz.thirdParty(Can.Notes.write)(
    Tool.make('write_note', {
      description: 'Writes one new note',
      parameters: Schema.Struct({ text: Schema.NonEmptyString }),
      success: Note,
    }),
  ),
);

export type Note = typeof Note.Type;
