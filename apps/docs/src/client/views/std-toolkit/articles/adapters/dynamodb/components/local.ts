import { Effect, Schema } from 'effect';
import { Migrations } from '@kestack/std-toolkit/migrations';
import { StdTable } from '@kestack/std-toolkit/table';
import { DynamoDB } from '@kestack/std-toolkit/dynamodb';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();

const table = StdTable.define('board').primary('pk', 'sk').build();
const tasks = table
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const board = StdTable.make(table, { tasks });

// DynamoDB Local on your machine. For a real region, drop `endpoint`.
const database = DynamoDB.database({
  region: 'local',
  endpoint: 'http://localhost:8090',
  credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
});

export const main = Effect.gen(function* () {
  // Local only: in production your deploy runs this.
  yield* DynamoDB.setup(Migrations.make(board), {
    database,
    tableName: 'board',
    mode: 'disposable',
  });
  yield* board.entities.tasks
    .insert({ boardId: 'work', taskId: 't1', title: 'Plan the week' })
    .pipe(
      Effect.provide(DynamoDB.layer(board, { database, tableName: 'board' })),
    );
}).pipe(
  Effect.ensuring(
    Effect.orDie(DynamoDB.deleteTable({ database, tableName: 'board' })),
  ),
);
