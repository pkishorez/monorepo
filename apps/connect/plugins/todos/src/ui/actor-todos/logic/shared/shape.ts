import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Computer, Plugin, Transport } from '@kestack/connect-plugin/ui';
import { TITLE_MAX, Todo } from '../../../../actions.ts';
import { TodosPlugin } from '../../../../plugin.ts';

export const todos = Plugin.client(TodosPlugin);

export const PICKED_KEY = 'todos:picked';

export const keptPick = () => {
  try {
    return globalThis.localStorage?.getItem(PICKED_KEY) ?? null;
  } catch {
    return null;
  }
};

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const TodosShape = Actor.define('Todos', {
  description:
    'Every Computer that runs Todos in a sidebar, and the to-dos of the one picked: writable while it is online, and the last this device saw, read-only, while it is away.',
  requires: [Transport],
  model: {
    draft: Schema.String,
    picked: Schema.NullOr(Schema.String),
    adding: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
    returned: Schema.Finite,
  },
  data: {
    computers: { schema: Schema.NullOr(Schema.Array(Computer)), initial: null },
    everywhere: {
      schema: Schema.Record(Schema.String, Schema.Array(Todo)),
      initial: {},
    },
    remembered: { schema: Schema.NullOr(Schema.String), initial: null },
  },
  message: {
    Drafted: asked(
      { title: Schema.String.check(Schema.isMaxLength(TITLE_MAX)) },
      'Type the title of the next to-do',
    ),
    Picked: asked(
      { place: Schema.String },
      'Show one Computer, by its id, and add the next to-do to it; this device remembers it for next time',
    ),
    AddAsked: asked(
      {},
      'Add the typed to-do to the Computer shown; refused while it is away',
    ),
    Marked: asked(
      { id: Schema.String, done: Schema.Boolean },
      'Mark one to-do of the Computer shown, by its id, done or not done; refused while that Computer is away',
    ),
    Removed: asked(
      { id: Schema.String },
      'Remove one to-do of the Computer shown, by its id, for good; refused while that Computer is away',
    ),
    Added: { failed: Schema.NullOr(Schema.String) },
    Ended: { failed: Schema.NullOr(Schema.String) },
  },
});
