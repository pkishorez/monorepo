import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { StdTable } from '../../std-table/table/index.js';
import type { StoredItem } from '../../std-table/shared/table-contract/index.js';
import { unmarshall } from '../table/shared/attribute-value/index.js';
import { itemSchema } from '../table/item-schema/index.js';

const table = StdTable.define('people')
  .primary('PK', 'SK')
  .gsi('byEmail', 'GSI1PK', 'GSI1SK')
  .build();

const schema = itemSchema(table);

const item: StoredItem = {
  pk: 'Person|organization-1',
  sk: 'person-1',
  meta: {
    _e: 'Person',
    _u: '2026-08-13T00:00:00.000Z',
    _d: false,
  },
  data: { _v: 'v2', email: 'person@example.com', name: 'Person' },
  keys: {
    GSI1PK: 'Person|person@example.com',
    GSI1SK: 'person-1',
  },
};

describe('DynamoDB item schema', () => {
  it('uses top-level metadata and configured index attribute names', () => {
    const decoded = Schema.decodeSync(schema)(item);

    expect(unmarshall(decoded)).toEqual({
      PK: item.pk,
      SK: item.sk,
      _e: item.meta._e,
      _v: item.data._v,
      _u: item.meta._u,
      _d: item.meta._d,
      data: item.data,
      GSI1PK: item.keys.GSI1PK,
      GSI1SK: item.keys.GSI1SK,
    });
    expect(Schema.encodeSync(schema)(decoded)).toEqual(item);
  });

  it('fails with a parse error on an item missing its key attributes', async () => {
    const result = await Effect.runPromise(
      Effect.result(Schema.encodeEffect(schema)({ _e: { S: 'Person' } })),
    );
    expect(result._tag).toBe('Failure');
  });
});
