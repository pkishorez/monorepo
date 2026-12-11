import { Effect } from 'effect';
import * as DynamoDBResource from '@alchemy.run/aws/DynamoDB';
import {
  DynamoDB as DynamoDBAdapter,
  type DynamoTableTopology,
} from '../../db/dynamodb/index.js';
import { assertEntitiesComplete, type StdTableMeta } from '../../db/index.js';
import type { TableMode } from '../../db/index.js';
import { TableSnapshot } from '../../snapshot/index.js';
import {
  SnapshotCheck,
  SnapshotRecord,
  type TableSnapshotProps,
} from './snapshot.js';

interface DynamoTable {
  readonly meta: Pick<
    StdTableMeta,
    | 'logicalName'
    | 'primary'
    | 'localSecondaryIndexes'
    | 'globalSecondaryIndexes'
    | 'entities'
  >;
}

interface DynamoDBTableOptions {
  readonly table: DynamoTable;
  readonly tableName: string;
  readonly mode: TableMode;
}

const tableProps = (topology: DynamoTableTopology, tableName: string) => {
  const attributes = Object.fromEntries(
    topology.AttributeDefinitions.map((attribute) => [
      attribute.AttributeName,
      attribute.AttributeType,
    ]),
  );
  const partitionKey = topology.KeySchema.find(
    (key) => key.KeyType === 'HASH',
  )!.AttributeName;
  const sortKey = topology.KeySchema.find(
    (key) => key.KeyType === 'RANGE',
  )?.AttributeName;
  return {
    tableName,
    partitionKey,
    attributes,
    billingMode: topology.BillingMode,
    ...(sortKey === undefined ? {} : { sortKey }),
    ...(topology.LocalSecondaryIndexes === undefined
      ? {}
      : {
          localSecondaryIndexes: topology.LocalSecondaryIndexes.map(
            (index) => ({
              indexName: index.IndexName,
              sortKey: index.KeySchema.find((key) => key.KeyType === 'RANGE')!
                .AttributeName,
              projection: index.Projection,
            }),
          ),
        }),
    ...(topology.GlobalSecondaryIndexes === undefined
      ? {}
      : {
          globalSecondaryIndexes: topology.GlobalSecondaryIndexes.map(
            (index) => {
              const indexSortKey = index.KeySchema.find(
                (key) => key.KeyType === 'RANGE',
              )?.AttributeName;
              return {
                indexName: index.IndexName,
                partitionKey: index.KeySchema.find(
                  (key) => key.KeyType === 'HASH',
                )!.AttributeName,
                ...(indexSortKey === undefined
                  ? {}
                  : { sortKey: indexSortKey }),
                projection: index.Projection,
                ...(index.ProvisionedThroughput === undefined
                  ? {}
                  : { provisionedThroughput: index.ProvisionedThroughput }),
              };
            },
          ),
        }),
  };
};

export const snapshotProps = (options: DynamoDBTableOptions) =>
  TableSnapshot.serialize(TableSnapshot.capture(options.table)).pipe(
    Effect.orDie,
    Effect.map((snapshot): TableSnapshotProps => ({
      tableName: options.tableName,
      mode: options.mode,
      snapshot,
      localIndexOrder: Object.keys(options.table.meta.localSecondaryIndexes),
    })),
  );

/**
 * Creates or updates the DynamoDB table, checked against the snapshot the
 * table keeps.
 *
 * It never replaces or wipes the table: a breaking change, a new physical
 * name, or an index change other than adding a global secondary index fails
 * the deploy. The way past is a new `DynamoDB.table` resource, with its own id
 * and table name.
 */
const table = (id: string, options: DynamoDBTableOptions) =>
  Effect.gen(function* () {
    assertEntitiesComplete(options.table);
    const topology = DynamoDBAdapter.getTableDefinition(options.table);
    const props = yield* snapshotProps(options);
    const check = yield* SnapshotCheck(`${id}SnapshotCheck`, props);
    const dynamoTable = yield* DynamoDBResource.Table(id, {
      ...tableProps(topology, options.tableName),
      tableName: check.tableName,
    });
    yield* SnapshotRecord(`${id}SnapshotRecord`, {
      ...props,
      tableName: dynamoTable.tableName,
    });
    return dynamoTable;
  });

export const DynamoDB = { table } as const;
