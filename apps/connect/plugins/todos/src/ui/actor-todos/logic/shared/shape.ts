import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { Plugin, Transport } from '@kestack/connect-plugin/ui';
import { TITLE_MAX, watch } from '../../../../actions.ts';
import { TodosPlugin } from '../../../../plugin.ts';

export const TodosReplica = Plugin.replica(TodosPlugin, {
  todos: { from: watch },
});

export const TodosOn = Replica.read('TodosOn', {
  uses: [TodosReplica],
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }) =>
    (q) =>
      q
        .from({ todo: TodosReplica.at(computer).todos })
        .orderBy(({ todo }) => todo.createdAt, 'desc'),
});

export const Change = Schema.TaggedUnion({
  Add: { title: Schema.String },
  Mark: { id: Schema.String, done: Schema.Boolean },
  Remove: { id: Schema.String },
});
export type Change = typeof Change.Type;

export const Asked = Schema.Struct({
  computer: Schema.String,
  change: Change,
});
export type Asked = typeof Asked.Type;

export const Unsaved = Schema.Struct({
  computer: Schema.String,
  change: Change,
});
export type Unsaved = typeof Unsaved.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const TodosShape = Actor.define('Todos', {
  description:
    'The to-dos of one Computer, kept on this device: writable while it is online, each change shown at once, and the last this device saw, read-only, while it is away.',
  requires: [TodosReplica, Transport],
  props: Plugin.One,
  model: {
    draft: Schema.String,
    latest: Schema.Array(Asked),
    unsaved: Schema.Array(Unsaved),
  },
  data: { todos: TodosOn.result },
  message: {
    Drafted: asked(
      { title: Schema.String.check(Schema.isMaxLength(TITLE_MAX)) },
      'Type the title of the next to-do',
    ),
    AddAsked: asked(
      {},
      'Add the typed to-do to the Computer shown, at once; refused while it is away',
    ),
    Marked: asked(
      { id: Schema.String, done: Schema.Boolean },
      'Mark one to-do of the Computer shown, by its id, done or not done; refused while that Computer is away',
    ),
    Removed: asked(
      { id: Schema.String },
      'Remove one to-do of the Computer shown, by its id, for good; refused while that Computer is away',
    ),
    RetryAsked: asked(
      { change: Change },
      'Try a change again that its Computer did not save',
    ),
    Dropped: asked(
      { change: Change },
      'Give up on a change that its Computer did not save',
    ),
    Failed: Unsaved.fields,
  },
});
