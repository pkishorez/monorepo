import { Effect, Schema } from 'effect';
import { EntityESchema, ESchema } from '../../../../eschema/index.js';
import { StdTable } from '../table.js';
import type { StdTableService } from '../../contract/index.js';

const Todo = EntityESchema.make('Todo', 'todoId', {
  listId: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
}).build();
const Settings = ESchema.make('Settings', { theme: Schema.String }).build();

const table = StdTable.define('app')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();
const todos = table
  .entity(Todo)
  .primary({ pk: ['listId'] })
  .index('GSI1', 'byTitle', { pk: ['title'] })
  .build();
const settings = table.singleEntity(Settings).default({ theme: 'light' });

const App = StdTable.make(table, { todos, settings });

const program: Effect.Effect<
  unknown,
  unknown,
  StdTableService<'app'>
> = Effect.gen(function* () {
  yield* App.todos.insert({
    listId: 'l',
    todoId: 't',
    title: 'x',
    done: false,
  });
  yield* App.todos.query('byTitle', { pk: { title: 'x' }, '>=': null });
  yield* App.settings.getAndUpdate({ theme: 'dark' });
  yield* App.transact([
    yield* App.todos.insertOp({
      listId: 'l',
      todoId: 'u',
      title: 'y',
      done: true,
    }),
  ]);
});
void program;
void App.snapshot.logicalName;

// @ts-expect-error a built entity has no operations
void todos.insert;
// @ts-expect-error no such pattern
void App.todos.query('nope', {} as never);

const other = StdTable.define('billing').primary('pk', 'sk').build();
const invoices = other.entity(Todo).primary().build();
// @ts-expect-error entity from another table
StdTable.make(table, { invoices });
// @ts-expect-error reserved name
StdTable.make(table, { snapshot: todos });
