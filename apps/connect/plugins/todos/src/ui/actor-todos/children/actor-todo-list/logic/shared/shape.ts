import { Effect, Schedule, Schema, Stream } from 'effect';
import { inArray } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import {
  atOf,
  ConnectUiHost,
  PluginInstances,
  PluginUi,
} from '@kestack/connect-plugin/ui';
import { nextUlid } from '@kestack/std-toolkit/core';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  Replica,
  type Strategy,
  type Wire,
} from '@kestack/std-toolkit/replica';
import {
  TITLE_MAX,
  type Todo,
  TodosPlugin,
} from '@kestack/connect-plugin-todos/api';

export const TodoRow = EntityESchema.make('Todo', 'id', {
  place: Schema.String,
  todo: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  createdAt: Schema.Finite,
}).build();
export type TodoRow = typeof TodoRow.Type;

export const rowIdOf = (place: string, todo: string) => `${place}|${todo}`;

const encodeRow = Schema.encodeEffect(TodoRow.entity);

export const wireOf = (place: string, todo: Todo, removed = false) =>
  Effect.flatMap(nextUlid, (_u) =>
    encodeRow({
      value: {
        id: rowIdOf(place, todo.id),
        place,
        todo: todo.id,
        title: todo.title,
        done: todo.done,
        createdAt: todo.createdAt,
      },
      meta: { _e: 'Todo', _v: TodoRow.latestVersion, _d: removed, _u },
    }),
  ) as Effect.Effect<Wire, Schema.SchemaError>;

const signatureOf = (todo: Todo) => `${todo.done ? 1 : 0}${todo.title}`;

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

const Seen = Schema.Struct({
  seen: Schema.Record(Schema.String, Schema.String),
});

const RETRY = Schedule.spaced('2 seconds');

const watching = (
  place: string,
): Strategy<void, typeof Seen.Type, ConnectUiHost> => ({
  name: 'watch',
  state: Seen,
  initial: { seen: {} },
  run: ({ state }) => {
    let seen = state.seen;
    const heard = (now: ReadonlyArray<Todo>) =>
      Effect.gen(function* () {
        const change = changesOf(seen, now);
        seen = change.seen;
        const kept = yield* Effect.forEach(change.changed, (todo) =>
          wireOf(place, todo),
        );
        const removed = yield* Effect.forEach(change.gone, (id) =>
          wireOf(place, { id, title: '', done: false, createdAt: 0 }, true),
        );
        return { entities: [...kept, ...removed], state: { seen } };
      });
    const watched = Stream.unwrap(
      Effect.map(PluginUi.rpc(TodosPlugin), (rpc) =>
        Stream.unwrap(
          Effect.map(rpc.need(atOf(place)), (todos) => todos.Watch()),
        ),
      ),
    ).pipe(Stream.mapEffect(heard), Stream.retry(RETRY));
    return PluginUi.gate(TodosPlugin)({ key: place }).pipe(
      Stream.switchMap((reachable) => (reachable ? watched : Stream.empty)),
    );
  },
});

export const TodosReplica = Replica.make('todos', {
  gcTime: '30 seconds',
  collections: {
    todos: { schema: TodoRow, by: 'place', sync: watching },
  },
});

export const PlacedTodos = Replica.read('PlacedTodos', {
  uses: [TodosReplica],
  args: Schema.Struct({ places: Schema.Array(Schema.String) }),
  query:
    ({ places }) =>
    (q) =>
      q
        .from({ todo: TodosReplica.at().todos })
        .where(({ todo }) => inArray(todo.place, [...places]))
        .orderBy(({ todo }) => todo.createdAt, 'desc'),
});

export const TodoArgs = Schema.Struct({
  place: Schema.String,
  todo: Schema.Struct({
    id: Schema.String,
    title: Schema.String,
    done: Schema.Boolean,
    createdAt: Schema.Finite,
  }),
});

export const AddArgs = Schema.Struct({
  place: Schema.String,
  title: Schema.String,
  pending: Schema.String,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const PICKED_KEY = 'todos:picked';

const keptPick = () => {
  try {
    return globalThis.localStorage?.getItem(PICKED_KEY) ?? null;
  } catch {
    return null;
  }
};

export const Remembered = {
  read: ({
    set,
  }: {
    readonly set: (place: string | null) => Effect.Effect<void>;
  }) => Effect.flatMap(Effect.sync(keptPick), set),
};

export const TodoListShape = Actor.define('TodoList', {
  description:
    'The to-dos of one Todos Instance at a time, picked from every Instance on every Computer: saved on this device, and writable while its Computer is reachable.',
  requires: [ConnectUiHost, TodosReplica],
  model: {
    draft: Schema.String,
    picked: Schema.NullOr(Schema.String),
    adding: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
    returned: Schema.Finite,
  },
  props: Schema.Struct({ instances: Schema.NullOr(PluginInstances) }),
  data: {
    live: PlacedTodos.result,
    away: PlacedTodos.result,
    remembered: { schema: Schema.NullOr(Schema.String), initial: null },
  },
  message: {
    Drafted: asked(
      { title: Schema.String.check(Schema.isMaxLength(TITLE_MAX)) },
      'Type the title of the next to-do',
    ),
    Picked: asked(
      { place: Schema.String },
      'Show one Instance, as computer/name, and add the next to-do to it; this device remembers it for next time',
    ),
    AddAsked: asked(
      {},
      'Add the typed to-do to the Instance shown; refused while it or this device is offline',
    ),
    Marked: asked(
      { id: Schema.String, done: Schema.Boolean },
      'Mark one to-do, by its row id, done or not done; refused while its Computer is offline',
    ),
    Removed: asked(
      { id: Schema.String },
      'Remove one to-do, by its row id, for good; refused while its Computer is offline',
    ),
    Added: { failed: Schema.NullOr(Schema.String) },
    Ended: { failed: Schema.NullOr(Schema.String) },
  },
});
