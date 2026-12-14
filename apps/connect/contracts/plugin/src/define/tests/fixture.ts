import { Schema } from 'effect';
import { Action, Plugin } from '../index.js';

export class Missing extends Schema.TaggedError<Missing>()('Missing', {
  id: Schema.String,
}) {}

const Note = Schema.Struct({ id: Schema.String, text: Schema.String });

export const NotesPlugin = Plugin.define({
  name: 'notes',
  title: 'Notes',
  about: 'Notes kept on each Computer.',
  minCli: '0.0.0',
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
