import { Effect, Stream } from 'effect';
import { expect, it } from 'vitest';
import { scanStream } from '../../../std-table/table/scan.js';
import type { ScanInput } from '../../shared/client/generated/types.js';
import type { DynamoDBClient } from '../../shared/client/index.js';
import { makeTableContract } from '../table.js';

const table = {
  primary: { pk: 'pk', sk: 'sk' },
  localSecondaryIndexes: {},
  globalSecondaryIndexes: {},
} as const;

const key = (sk: string) => ({ pk: { S: 'Task' }, sk: { S: sk } });

const row = (sk: string) => ({
  ...key(sk),
  _e: { S: 'Task' },
  _u: { S: 'u' },
  _d: { BOOL: false },
  _v: { S: 'v1' },
  data: { M: { _v: { S: 'v1' } } },
});

it('reads on past an empty page that is not the last', async () => {
  const pages = new Map<string | undefined, object>([
    [undefined, { Items: [row('1')], LastEvaluatedKey: key('1') }],
    ['1', { Items: [], LastEvaluatedKey: key('2') }],
    ['2', { Items: [row('3')] }],
  ]);
  const client = {
    scan: ({ ExclusiveStartKey }: ScanInput) =>
      Effect.succeed(
        pages.get((ExclusiveStartKey as { sk?: { S: string } })?.sk?.S) ?? {},
      ),
  } as unknown as DynamoDBClient;

  const items = await Effect.runPromise(
    Stream.runCollect(scanStream(makeTableContract(client, table, 'tasks'), 1)),
  );

  expect(Array.from(items, ({ sk }) => sk)).toEqual(['1', '3']);
});
