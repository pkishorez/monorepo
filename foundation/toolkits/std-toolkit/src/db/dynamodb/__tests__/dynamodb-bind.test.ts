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
  tableName: `bind-${process.pid}-${++tableNumber}`,
  region: 'local',
  endpoint: local,
  credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
  mode: 'persistent' as const,
});

describe.skipIf(endpoint === undefined)('DynamoDB.bind', () => {
  const local = endpoint ?? '';

  it('sets up a missing table, then serves the layer', async () => {
    const board = makeBoard();
    const bound = DynamoDB.bind(board, config(local));

    await Effect.runPromise(bound.setup);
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
      }).pipe(Effect.provide(bound.layer)),
    );
    const stored = await Effect.runPromise(
      board.meta.storedSnapshot.snapshot
        .get()
        .pipe(Effect.provide(bound.layer)),
    );

    expect(found.items.map(({ value }) => value.taskId)).toEqual(['t']);
    expect(stored.value.hash).not.toBeNull();
  });

  it('runs again on a set-up table without change', async () => {
    const board = makeBoard();
    const bound = DynamoDB.bind(board, config(local));

    await Effect.runPromise(bound.setup);
    await expect(Effect.runPromise(bound.setup)).resolves.toBeUndefined();
  });

  it('refuses a table whose keys differ from the code', async () => {
    const shared = config(local);
    const narrow = StdTable.make(
      StdTable.define('board').primary('pk', 'sk').build(),
      {},
    );
    await Effect.runPromise(DynamoDB.bind(narrow, shared).setup);

    const result = await Effect.runPromise(
      Effect.result(DynamoDB.bind(makeBoard(), shared).setup),
    );

    expect(result._tag).toBe('Failure');
    expect(result._tag === 'Failure' && result.failure).toMatchObject({
      _tag: 'SetupRefused',
      reason: 'keys-differ',
    });
  });

  it('keeps the rows of a disposable table set up for the first time', async () => {
    const board = makeBoard();
    const disposable = { ...config(local), mode: 'disposable' as const };
    const bound = DynamoDB.bind(board, disposable);
    await Effect.runPromise(DynamoDB.createTable(board, disposable));
    await Effect.runPromise(
      board.entities.tasks
        .insert({ boardId: 'b', taskId: 't', title: 'Plan' })
        .pipe(Effect.provide(bound.layer)),
    );

    await Effect.runPromise(bound.setup);
    const kept = await Effect.runPromise(
      board.entities.tasks
        .get({ boardId: 'b', taskId: 't' })
        .pipe(Effect.provide(bound.layer)),
    );

    expect(kept?.value.title).toBe('Plan');
  });
});
