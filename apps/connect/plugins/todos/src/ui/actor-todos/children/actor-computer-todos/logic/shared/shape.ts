import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect/plugin';
import { Todo } from '../../../../../../server/rpc/todos/contract/index.ts';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const ComputerTodosShape = Actor.define('ComputerTodos', {
  description:
    "One Computer's to-dos, live from its todos Plugin: add one, mark one done or not, remove one.",
  requires: [PluginLinks],
  input: Schema.Struct({ computer: Schema.String, name: Schema.String }),
  model: {
    computer: Schema.String,
    name: Schema.String,
    todos: Schema.Array(Todo),
    problem: Schema.NullOr(Schema.String),
  },
  state: Schema.TaggedUnion({
    Loading: {},
    Ready: {},
    Failed: { reason: Schema.String },
  }),
  message: {
    Watched: { todos: Schema.Array(Todo) },
    WatchFailed: { reason: Schema.String },
    Called: {},
    CallFailed: { reason: Schema.String },
    Retried: asked({}, 'Ask this Computer for its to-dos again'),
    Added: asked(
      { title: Schema.String },
      'Add a to-do on this Computer; a blank title is ignored',
    ),
    Marked: asked(
      { id: Schema.String, done: Schema.Boolean },
      'Mark one of this Computer’s to-dos done, or not done',
    ),
    Removed: asked(
      { id: Schema.String },
      'Remove one of this Computer’s to-dos',
    ),
  },
});
