import { Migrations } from '../../migrations/index.js';
import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { StdTable } from '../../std-table/table/index.js';
import { DynamoDB } from '../index.js';

const endpoint = process.env.DYNAMODB_LOCAL_ENDPOINT;
const required = process.env.REQUIRE_DYNAMODB_LOCAL === 'true';

if (endpoint === undefined && required)
  throw new Error(
    'DYNAMODB_LOCAL_ENDPOINT is required when REQUIRE_DYNAMODB_LOCAL=true',
  );

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();

const makeBoard = () => {
  const table = StdTable.define('board')
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();
  const tasks = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .index('GSI1', 'byTitle', { pk: ['title'] })
    .build();
  return StdTable.make(table, { tasks });
};

let tableNumber = 0;
const config = (local: string) => ({
  tableName: `setup-${process.pid}-${++tableNumber}`,
  database: DynamoDB.database({
    region: 'local',
    endpoint: local,
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
  }),
  mode: 'persistent' as const,
});

describe.skipIf(endpoint === undefined)('DynamoDB setup and layer', () => {
  const local = endpoint ?? '';

  it('sets up a missing table, then serves the layer', async () => {
    const board = makeBoard();
    const target = config(local);
    const setup = DynamoDB.setup(Migrations.make(board), target);
    const layer = DynamoDB.layer(board, target);

    await Effect.runPromise(setup);
    const found = await Effect.runPromise(
      Effect.gen(function* () {
        yield* board.entities.tasks.insert({
          boardId: 'b',
          taskId: 't',
          title: 'Plan',
        });
        return yield* board.entities.tasks.query('byTitle', {
          pk: { title: 'Plan' },
          '>=': null,
        });
      }).pipe(Effect.provide(layer)),
    );
    const stored = await Effect.runPromise(
      board.meta.storedSnapshot.snapshot.get().pipe(Effect.provide(layer)),
    );

    expect(found.items.map(({ value }) => value.taskId)).toEqual(['t']);
    expect(stored.value.hash).not.toBeNull();
  });

  it('runs again on a set-up table without change', async () => {
    const board = makeBoard();
    const target = config(local);
    const setup = DynamoDB.setup(Migrations.make(board), target);

    await Effect.runPromise(setup);
    await expect(Effect.runPromise(setup)).resolves.toBeUndefined();
  });

  it.each([0, -1, 1.5, Number.NaN])(
    'refuses %s parts, which would move only some rows or none',
    async (parts) => {
      const result = await Effect.runPromise(
        Effect.result(
          DynamoDB.setup(Migrations.make(makeBoard()), {
            ...config(local),
            parts,
          }),
        ),
      );
      expect(result).toMatchObject({ failure: { _tag: 'OperationFailure' } });
    },
  );

  it('refuses a table whose keys differ from the code', async () => {
    const shared = config(local);
    const narrow = StdTable.make(
      StdTable.define('board').primary('pk', 'sk').build(),
      {},
    );
    await Effect.runPromise(DynamoDB.setup(Migrations.make(narrow), shared));

    const result = await Effect.runPromise(
      Effect.result(DynamoDB.setup(Migrations.make(makeBoard()), shared)),
    );

    expect(result._tag).toBe('Failure');
    expect(result._tag === 'Failure' && result.failure).toMatchObject({
      _tag: 'SetupRefused',
      reason: 'keys-differ',
    });
  });
});
