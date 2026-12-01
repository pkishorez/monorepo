import { Effect, Schema, Stream } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { atOf, PluginLinks, PluginUi } from '@kestack/connect/plugin/ui';
import { nextUlid } from '@kestack/std-toolkit/core';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  Replica,
  Store,
  type Strategy,
  type Wire,
} from '@kestack/std-toolkit/replica';
import { type Todo, TodosPlugin } from '@kestack/connect-plugin-todos/api';

export const TodoRow = EntityESchema.make('Todo', 'id', {
  title: Schema.String,
  done: Schema.Boolean,
  createdAt: Schema.Finite,
}).build();
export type TodoRow = typeof TodoRow.Type;

const encodeTodo = Schema.encodeEffect(TodoRow.entity);

export const wireOf = (todo: Todo, removed = false) =>
  Effect.flatMap(nextUlid, (_u) =>
    encodeTodo({
      value: {
        id: todo.id,
        title: todo.title,
        done: todo.done,
        createdAt: todo.createdAt,
      },
      meta: { _e: 'Todo', _v: TodoRow.latestVersion, _d: removed, _u },
    }),
  ) as Effect.Effect<Wire, Schema.SchemaError>;

const signatureOf = (todo: Todo) => `${todo.done ? 1 : 0}${todo.title}`;

const Seen = Schema.Struct({
  seen: Schema.Record(Schema.String, Schema.String),
});

export const changesOf = (
  seen: Readonly<Record<string, string>>,
  now: ReadonlyArray<Todo>,
) => {
  const next = Object.fromEntries(
    now.map((todo) => [todo.id, signatureOf(todo)]),
  );
  return {
    changed: now.filter((todo) => seen[todo.id] !== next[todo.id]),
    gone: Object.keys(seen).filter((id) => !(id in next)),
    seen: next,
  };
};

const watching: Strategy<string, typeof Seen.Type, PluginLinks> = {
  name: 'watch',
  state: Seen,
  initial: { seen: {} },
  run: ({ key, state }) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const rpc = yield* PluginUi.rpc(TodosPlugin);
        const todos = yield* rpc.need(atOf(key));
        let seen = state.seen;
        return todos.Watch().pipe(
          Stream.mapEffect((now) =>
            Effect.gen(function* () {
              const change = changesOf(seen, now);
              seen = change.seen;
              const kept = yield* Effect.forEach(change.changed, (todo) =>
                wireOf(todo),
              );
              const removed = yield* Effect.forEach(change.gone, (id) =>
                wireOf({ id, title: '', done: false, createdAt: 0 }, true),
              );
              return {
                entities: [...kept, ...removed],
                state: { seen: change.seen },
              };
            }),
          ),
        );
      }),
    ),
};

export const TodosReplica = Replica.make('todos', {
  key: Schema.String,
  gate: PluginUi.gate(TodosPlugin),
  gcTime: '30 seconds',
  collections: { todos: { schema: TodoRow, sync: watching } },
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const InstancePage = Page.define({
  description:
    'One Instance’s to-dos, saved on this device and read-only while it or this device is offline, and a new to-do added to it.',
  path: '/:computer/:name',
  params: { computer: Schema.String, name: Schema.String },
});

export const TodosShape = Page.define({
  description:
    'The todos Plugin: every Computer that runs it with its Instances, each Instance’s to-dos a page under it.',
  path: PluginUi.path(TodosPlugin),
  requires: [PluginLinks, Store],
  pages: { Instance: InstancePage },
  data: { instances: PluginUi.instances },
  model: { dropped: Schema.Array(Schema.String) },
  message: {
    Picked: asked(
      { computer: Schema.String, name: Schema.String },
      'Show this Instance’s to-dos in place of the ones shown, from the list standing beside them',
    ),
    UpAsked: asked({}, 'Leave Todos for the Connect home screen'),
    Dropped: { keys: Schema.Array(Schema.String) },
  },
});
