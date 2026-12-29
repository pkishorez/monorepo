import { Effect, Fiber } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { StdTable } from '../../std-table/table/index.js';
import type { DynamoDBClient } from '../shared/client/index.js';
import { DynamoDB } from '../index.js';
import { ensureDynamoTable } from '../setup/index.js';

const table = StdTable.define('people')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

const activeClient = (
  createTable: (input: unknown) => Effect.Effect<unknown, unknown>,
) =>
  ({
    createTable,
    describeTable: () => Effect.succeed({ Table: { TableStatus: 'ACTIVE' } }),
  }) as unknown as DynamoDBClient;

describe('DynamoDB setup', () => {
  it('creates a missing table with the projected topology', async () => {
    const requests: unknown[] = [];
    const client = activeClient((input) => {
      requests.push(input);
      return Effect.succeed({});
    });

    await Effect.runPromise(ensureDynamoTable(client, table, 'people-table'));

    expect(requests).toEqual([
      expect.objectContaining({
        TableName: 'people-table',
        BillingMode: 'PAY_PER_REQUEST',
        KeySchema: [
          { AttributeName: 'pk', KeyType: 'HASH' },
          { AttributeName: 'sk', KeyType: 'RANGE' },
        ],
        LocalSecondaryIndexes: [expect.objectContaining({ IndexName: 'LSI1' })],
        GlobalSecondaryIndexes: [
          expect.objectContaining({ IndexName: 'GSI1' }),
        ],
      }),
    ]);
    expect(DynamoDB.getTableDefinition(table)).not.toHaveProperty('TableName');
  });

  it('leaves an existing table as it is', async () => {
    const client = activeClient(() =>
      Effect.fail({ _tag: 'ResourceInUseException' }),
    );

    await expect(
      Effect.runPromise(ensureDynamoTable(client, table, 'people-table')),
    ).resolves.toBeUndefined();
  });

  it('waits until the table is ACTIVE before returning', async () => {
    let described = 0;
    const client = {
      createTable: () => Effect.succeed({}),
      describeTable: () =>
        Effect.sync(() => ({
          Table: { TableStatus: ++described < 3 ? 'CREATING' : 'ACTIVE' },
        })),
    } as unknown as DynamoDBClient;

    await Effect.runPromise(
      Effect.gen(function* () {
        const setup = yield* Effect.forkChild(
          ensureDynamoTable(client, table, 'people-table'),
          { startImmediately: true },
        );
        expect(described).toBe(1);
        yield* TestClock.adjust('500 millis');
        expect(described).toBe(2);
        yield* TestClock.adjust('500 millis');
        yield* Fiber.join(setup);
      }).pipe(Effect.provide(TestClock.layer())),
    );

    expect(described).toBe(3);
  });

  it('retains a setup failure cause', async () => {
    const cause = new Error('denied');
    const client = activeClient(() => Effect.fail(cause));

    const result = await Effect.runPromise(
      ensureDynamoTable(client, table, 'people-table').pipe(Effect.result),
    );

    expect(result).toMatchObject({
      _tag: 'Failure',
      failure: { operation: 'setup', cause },
    });
  });
});
