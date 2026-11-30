import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect/plugin';
import { Todo } from '@kestack/connect-plugin-todos/api';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const ComputerTodosShape = Actor.define('ComputerTodos', {
  description:
    "One todos Instance's to-dos, live: add one, mark one done or not, remove one.",
  requires: [PluginLinks],
  input: Schema.Struct({
    computer: Schema.String,
    instance: Schema.String,
    label: Schema.String,
  }),
  model: {
    computer: Schema.String,
    instance: Schema.String,
    label: Schema.String,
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
    Retried: asked({}, 'Ask this Instance for its to-dos again'),
    Added: asked(
      { title: Schema.String },
      'Add a to-do on this Instance; a blank title is ignored',
    ),
    Marked: asked(
      { id: Schema.String, done: Schema.Boolean },
      'Mark one of this Instance’s to-dos done, or not done',
    ),
    Removed: asked(
      { id: Schema.String },
      'Remove one of this Instance’s to-dos',
    ),
  },
});
