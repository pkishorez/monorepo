import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Origins, ConnectUiHost } from '@kestack/connect-plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { TodosReplica } from '../../../../../../logic/shared/index.ts';

export const InstanceTodos = Replica.read('InstanceTodos', {
  uses: [TodosReplica],
  args: Schema.Struct({ key: Schema.String }),
  query:
    ({ key }) =>
    (q) =>
      q
        .from({ todo: TodosReplica.at(key).todos })
        .orderBy(({ todo }) => todo.createdAt, 'desc'),
});

export const TodoArgs = Schema.Struct({
  key: Schema.String,
  todo: Schema.Struct({
    id: Schema.String,
    title: Schema.String,
    done: Schema.Boolean,
    createdAt: Schema.Finite,
  }),
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const TodoListShape = Actor.define('TodoList', {
  description:
    'One Instance’s to-dos as this device saved them, kept fresh while it is reachable: mark one done or not, remove one.',
  requires: [ConnectUiHost, TodosReplica],
  input: Schema.Struct({ key: Schema.String }),
  props: Schema.Struct({
    writable: Schema.Boolean,
    computerName: Schema.String,
    name: Schema.String,
    origins: Origins,
  }),
  model: {
    key: Schema.String,
    assets: Schema.Array(Schema.String),
    returned: Schema.Finite,
    problem: Schema.NullOr(Schema.String),
  },
  data: { todos: InstanceTodos.result },
  message: {
    Marked: asked(
      { id: Schema.String, done: Schema.Boolean },
      'Mark one to-do done, or not done; refused while the Instance or this device is offline',
    ),
    Removed: asked(
      { id: Schema.String },
      'Remove one to-do for good; refused while the Instance or this device is offline',
    ),
    Ended: { failed: Schema.NullOr(Schema.String) },
    AssetsHeard: { refs: Schema.Array(Schema.String) },
  },
});
