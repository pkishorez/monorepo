import { Effect, Layer, Schema } from 'effect';
import {
  collection,
  CONNECT,
  defineAppContract,
  mutation,
  Refused,
} from '@kestack/connect-sdk/contract';
import { fakeDisk } from '@kestack/connect-sdk/fake';
import {
  appHandlersLayer,
  defineAppServer,
  runAppServer,
} from '@kestack/connect-sdk/server';
import type { AppServerGiven } from '@kestack/connect-sdk/server';
import { netHttpServerLayer } from '@kestack/rpc-toolkit/rpc/fake';
import type { Net } from '@kestack/rpc-toolkit/rpc/fake';
import { StdTable } from '@kestack/std-toolkit/table';
import { Memory } from '@kestack/std-toolkit/memory';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const pretendApp = (id: string, name: string, icon: string) => ({
  id,
  name,
  icon,
  description: `Stands in for ${name}`,
  connect: CONNECT,
});

export const apps = [
  pretendApp('todos', 'Todos', 'check'),
  pretendApp('library', 'Library', 'book-open'),
];

const Todo = EntityESchema.make('Todo', 'todoId', {
  list: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
}).build();

const LIST = 'all';

const THINGS = [
  'Buy milk',
  'Call the dentist',
  'Water the plants',
  'Send the invoice',
  'Book the train',
  'Return the parcel',
  'Fix the bike',
  'Pay the rent',
  'Write to Grace',
  'Sort the photos',
];

const table = StdTable.define('pretend-app')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

const todosTable = StdTable.make(table, {
  todos: table
    .entity(Todo)
    .primary({ pk: ['list'] })
    .index('LSI1', 'byUpdate', { sk: ['_u'] })
    .build(),
});

const { todos } = todosTable.entities;

const contract = defineAppContract({
  Todos: collection({
    entity: Todo,
    mcp: 'Everything there is to do.',
    card: ({ title, done }) => ({ title, line: done ? 'Done' : null }),
  }),
  UpdateTodo: mutation({
    input: { todoId: Schema.String, done: Schema.Boolean },
    changes: Todo,
    mcp: { does: 'change', description: 'Marks a todo done or not done.' },
  }),
  DeleteTodo: mutation({
    input: { todoId: Schema.String },
    changes: Todo,
    mcp: { does: 'delete', description: 'Deletes a todo for good.' },
  }),
});

const refused = (error: unknown) => new Refused({ why: String(error) });

const todosServer = defineAppServer({
  contract,
  table: todosTable,
  handlers: appHandlersLayer(contract, {
    Todos: {
      page: (after) =>
        todos
          .query('byUpdate', {
            pk: { list: LIST },
            '>': after === null ? null : { _u: after },
          })
          .pipe(Effect.mapError(refused)),
      notices: todos.subscribe({ list: LIST }),
    },
    UpdateTodo: ({ todoId, done }) =>
      todos
        .getAndUpdate({ list: LIST, todoId }, { done })
        .pipe(Effect.mapError(refused)),
    DeleteTodo: ({ todoId }) =>
      todos.delete({ list: LIST, todoId }).pipe(Effect.mapError(refused)),
  }).pipe(
    Layer.provideMerge(
      Layer.effectDiscard(
        Effect.forEach(THINGS, (title, at) =>
          todos.insert({ todoId: `${at + 1}`, list: LIST, title, done: false }),
        ).pipe(Effect.orDie),
      ),
    ),
  ),
});

const emptyContract = defineAppContract({});

const emptyServer = defineAppServer({
  contract: emptyContract,
  table: StdTable.make(
    StdTable.define('pretend-app').primary('pk', 'sk').build(),
    {},
  ),
  handlers: appHandlersLayer(emptyContract, {}),
});

export const runPretendApp =
  (address: string) =>
  ({
    name,
    env,
  }: {
    readonly name: string;
    readonly env: Readonly<Record<string, string>>;
  }) =>
    Effect.flatMap(Effect.context<Net>(), (onNet) => {
      const given: AppServerGiven = {
        connect: {
          url: env['CONNECT_URL'] ?? '',
          pass: env['APP_PASS'] ?? '',
        },
        listen: (port) =>
          netHttpServerLayer(address, port).pipe(
            Layer.provide(Layer.succeedContext(onNet)),
          ),
        disk: fakeDisk(),
        bindTable: (bound) => ({
          layer: Memory.layer(bound),
          setup: Effect.void,
        }),
        cardPage: { uri: `ui://${name}/pretend.html`, html: name },
      };
      return name === 'todos'
        ? runAppServer(todosServer, given)
        : runAppServer(emptyServer, given);
    });
