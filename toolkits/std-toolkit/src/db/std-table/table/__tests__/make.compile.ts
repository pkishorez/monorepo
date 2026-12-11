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
  yield* App.entities.todos.insert({
    listId: 'l',
    todoId: 't',
    title: 'x',
    done: false,
  });
  yield* App.entities.todos.query('byTitle', {
    pk: { title: 'x' },
    '>=': null,
  });
  yield* App.entities.settings.getAndUpdate({ theme: 'dark' });
  yield* App.transact([
    yield* App.entities.todos.tx.insert({
      listId: 'l',
      todoId: 'u',
      title: 'y',
      done: true,
    }),
  ]);
});
void program;
void App.meta.snapshot.logicalName;
void StdTable.snapshot(App).logicalName;

// @ts-expect-error a built entity has no operations
void todos.insert;
// @ts-expect-error no such pattern
void App.entities.todos.query('nope', {} as never);

const other = StdTable.define('billing').primary('pk', 'sk').build();
const invoices = other.entity(Todo).primary().build();
// @ts-expect-error entity from another table
StdTable.make(table, { invoices });

// Previously reserved names like `scan`, `snapshot`, `transact`, and `entities`
// work freely as entity keys under `table.entities.*`.
const namesTable = StdTable.define('free-names').primary('pk', 'sk').build();
const scan = namesTable
  .entity(EntityESchema.make('Scan', 'id', { a: Schema.String }).build())
  .primary()
  .build();
const snapshot = namesTable
  .entity(EntityESchema.make('Snap', 'id', { a: Schema.String }).build())
  .primary()
  .build();
const transact = namesTable
  .entity(EntityESchema.make('Tx', 'id', { a: Schema.String }).build())
  .primary()
  .build();
const entities = namesTable
  .entity(EntityESchema.make('Ent', 'id', { a: Schema.String }).build())
  .primary()
  .build();
const freeNames = StdTable.make(namesTable, {
  scan,
  snapshot,
  transact,
  entities,
});
void freeNames.entities.scan.get({ id: '1' });
void freeNames.entities.snapshot.get({ id: '1' });
void freeNames.entities.transact.get({ id: '1' });
void freeNames.entities.entities.get({ id: '1' });
