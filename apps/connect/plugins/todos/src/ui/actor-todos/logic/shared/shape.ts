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

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const TodosShape = Actor.define('Todos', {
  description:
    'Every Computer that runs Todos in a sidebar, and the to-dos of the one picked, kept on this device: writable while it is online, each change shown at once, and the last this device saw, read-only, while it is away.',
  requires: [TodosReplica, Plugin.Connect, Transport],
  model: {
    draft: Schema.String,
    picked: Schema.NullOr(Schema.String),
    problem: Schema.NullOr(Schema.String),
  },
  data: {
    computers: Plugin.Computers.result,
    picked: Plugin.Picked.result,
    todos: TodosOn.result,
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
      'Add the typed to-do to the Computer shown, at once; it goes again if that Computer refuses it; refused while it is away',
    ),
    Marked: asked(
      { id: Schema.String, done: Schema.Boolean },
      'Mark one to-do of the Computer shown, by its id, done or not done; refused while that Computer is away',
    ),
    Removed: asked(
      { id: Schema.String },
      'Remove one to-do of the Computer shown, by its id, for good; refused while that Computer is away',
    ),
    Settled: { place: Schema.String },
    Ended: { failed: Schema.NullOr(Schema.String) },
  },
});
