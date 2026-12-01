import { Effect, Queue, Schema, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  clientOf,
  instancesOf,
  PluginLinks,
  PluginStatus,
  type InstanceAt,
} from '@kestack/connect/plugin';
import { nextUlid } from '@kestack/std-toolkit/core';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  Replica,
  Store,
  type Strategy,
  type Wire,
} from '@kestack/std-toolkit/replica';
import { type Todo, TodosPlugin } from '@kestack/connect-plugin-todos/api';

export const keyOf = (at: InstanceAt) => `${at.computer}/${at.name}`;

export const instanceAt = (key: string): InstanceAt => {
  const at = key.lastIndexOf('/');
  return { computer: key.slice(0, at), name: key.slice(at + 1) };
};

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
        const todos = yield* clientOf(TodosPlugin, instanceAt(key));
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

const onlineNow = () =>
  typeof navigator === 'undefined' || navigator.onLine !== false;

export const onlineChanges: Stream.Stream<boolean> =
  typeof window === 'undefined'
    ? Stream.concat(Stream.make(true), Stream.never)
    : Stream.callback<boolean>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const told = () => void Queue.offerUnsafe(queue, onlineNow());
            told();
            window.addEventListener('online', told);
            window.addEventListener('offline', told);
            return told;
          }),
          (told) =>
            Effect.sync(() => {
              window.removeEventListener('online', told);
              window.removeEventListener('offline', told);
            }),
        ),
      ).pipe(Stream.changes);

const reachable = ({ key }: { readonly key: string }) =>
  Stream.unwrap(
    Effect.map(instancesOf(TodosPlugin), (lists) =>
      Stream.zipLatest(
        lists.pipe(
          Stream.map(({ instances }) =>
            instances.some((each) => keyOf(each) === key && each.reachable),
          ),
        ),
        onlineChanges,
      ).pipe(
        Stream.map(([open, online]) => open && online),
        Stream.changes,
      ),
    ),
  );

export const TodosReplica = Replica.make('todos', {
  key: Schema.String,
  gate: reachable,
  gcTime: '30 seconds',
  collections: { todos: { schema: TodoRow, sync: watching } },
});

export const Pick = EntityESchema.make('Pick', 'id', {
  instance: Schema.String,
}).build();

export const TodosDevice = Replica.make('todos-device', {
  collections: { picks: { schema: Pick } },
});

export const Instance = Schema.Struct({
  computer: Schema.String,
  computerName: Schema.String,
  name: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});
export type Instance = typeof Instance.Type;

export const Origins = Schema.Record(
  Schema.String,
  Schema.NullOr(Schema.String),
);

export const TodosShape = Actor.define('Todos', {
  description:
    "The todos Plugin's screen: the to-dos of one Instance at a time, saved on this device, read-only while it or this device is offline.",
  requires: [PluginLinks, Store],
  props: Schema.Struct({ pick: Schema.NullOr(Schema.String) }),
  model: {
    instances: Schema.Array(Instance),
    origins: Origins,
    savedAt: Schema.NullOr(Schema.Finite),
    heard: Schema.Boolean,
    online: Schema.Boolean,
    dropped: Schema.Array(Schema.String),
  },
  message: {
    InstancesHeard: {
      instances: Schema.Array(Instance),
      origins: Origins,
      savedAt: Schema.Finite,
      live: Schema.Boolean,
    },
    ConnectionChanged: { online: Schema.Boolean },
    Dropped: { keys: Schema.Array(Schema.String) },
    UpAsked: {},
    StatusAsked: { computer: Schema.String, instance: Schema.String },
  },
  emits: {
    Upped: {},
    StatusOpened: { computer: Schema.String, instance: Schema.String },
  },
});
