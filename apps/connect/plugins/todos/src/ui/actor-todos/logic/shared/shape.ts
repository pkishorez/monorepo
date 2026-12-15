import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Plugin, Replica, Transport } from '@kestack/connect-plugin/ui';
import { Changes, TodoRows } from '../../../replica/index.ts';

export const TodosOn = Replica.query('TodosOn', {
  requires: { todos: TodoRows },
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }, { todos }) =>
    (q) =>
      q
        .from({ todo: todos.at({ computer }) })
        .orderBy(({ todo }) => todo.createdAt, 'desc'),
});

const Change = Schema.Struct({
  computer: Schema.String,
  id: Schema.String,
  done: Schema.NullOr(Schema.Boolean),
});
export type Change = typeof Change.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const TodosShape = Actor.define('Todos', {
  description:
    'The to-dos of one Computer, kept on this device: writable while it is online, each change shown at once, and the last this device saw, read-only, while it is away.',
  requires: [...Replica.requires(TodosOn, Changes), Transport],
  props: Plugin.One,
  model: { latest: Schema.Array(Change) },
  data: { todos: TodosOn.data, changes: Changes.data },
  message: {
    Marked: asked(
      { id: Schema.String, done: Schema.Boolean },
      'Mark one to-do of the Computer shown, by its id, done or not done; refused while that Computer is away',
    ),
    Removed: asked(
      { id: Schema.String },
      'Remove one to-do of the Computer shown, by its id, for good; refused while that Computer is away',
    ),
    RetryAsked: asked(
      { id: Schema.String },
      'Try again the change to one to-do, by its id, that its Computer did not save',
    ),
    Dropped: asked(
      { id: Schema.String },
      'Give up on the change to one to-do, by its id, that its Computer did not save',
    ),
  },
});
