import type { TableDefinition } from '../../std-table/definition/index.js';
import type { CreateTableInput } from '../client/index.js';

type RawDynamoTable = Pick<
  TableDefinition,
  'primary' | 'localSecondaryIndexes' | 'globalSecondaryIndexes'
>;

type DynamoTable = RawDynamoTable | { readonly meta: RawDynamoTable };

export interface DynamoTableTopology {
  readonly AttributeDefinitions: NonNullable<
    CreateTableInput['AttributeDefinitions']
  >;
  readonly KeySchema: NonNullable<CreateTableInput['KeySchema']>;
  readonly LocalSecondaryIndexes?: NonNullable<
    CreateTableInput['LocalSecondaryIndexes']
  >;
  readonly GlobalSecondaryIndexes?: NonNullable<
    CreateTableInput['GlobalSecondaryIndexes']
  >;
  readonly BillingMode: 'PAY_PER_REQUEST';
}

export const getTableDefinition = (table: DynamoTable): DynamoTableTopology => {
  const source = 'meta' in table ? table.meta : table;
  const localIndexes = Object.values(source.localSecondaryIndexes);
  const globalIndexes = Object.values(source.globalSecondaryIndexes);
  const attributes = new Set([
    source.primary.pk,
    source.primary.sk,
    ...localIndexes.map(({ sk }) => sk),
    ...globalIndexes.flatMap(({ pk, sk }) => [pk, sk]),
  ]);
  return {
    AttributeDefinitions: [...attributes].map((AttributeName) => ({
      AttributeName,
      AttributeType: 'S',
    })),
    KeySchema: [
      { AttributeName: source.primary.pk, KeyType: 'HASH' },
      { AttributeName: source.primary.sk, KeyType: 'RANGE' },
    ],
    ...(localIndexes.length === 0
      ? {}
      : {
          LocalSecondaryIndexes: localIndexes.map((index) => ({
            IndexName: index.name,
            KeySchema: [
              { AttributeName: index.pk, KeyType: 'HASH' },
              { AttributeName: index.sk, KeyType: 'RANGE' },
            ],
            Projection: { ProjectionType: 'ALL' },
          })),
        }),
    ...(globalIndexes.length === 0
      ? {}
      : {
          GlobalSecondaryIndexes: globalIndexes.map((index) => ({
            IndexName: index.name,
            KeySchema: [
              { AttributeName: index.pk, KeyType: 'HASH' },
              { AttributeName: index.sk, KeyType: 'RANGE' },
            ],
            Projection: { ProjectionType: 'ALL' },
          })),
        }),
    BillingMode: 'PAY_PER_REQUEST',
  };
};
