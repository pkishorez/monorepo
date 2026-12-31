import * as DynamoDBResource from '@alchemy.run/aws/DynamoDB';
import { Action } from 'alchemy';
import { Effect } from 'effect';
import {
  checkParts,
  DynamoDB as DynamoDBAdapter,
  openDynamoTable,
  type DynamoTableTopology,
} from '../../db/dynamodb/index.js';
import { setUpTable, type Migrations, type TableMode } from '../../db/index.js';
import { versionsOf, type SerializedVersion } from '../shared/input/index.js';
import { TableCheck } from './check.js';
import { awsDatabase } from './database.js';

export interface DynamoDBSetupConfig {
  /** The physical table's name. */
  readonly tableName: string;
  /** Required: whether this table's data must survive every schema change. */
  readonly mode: TableMode;
  /**
   * How many readers a migration splits the table over.
   *
   * Defaults to 1. Raise it for a table of many GB.
   */
  readonly parts?: number;
}

interface DynamoDBSetupInput {
  readonly tableName: string;
  readonly mode: TableMode;
  readonly versions: readonly SerializedVersion[];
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

export const setUpDeployedTable = (
  migrations: Migrations,
  config: {
    readonly tableName: string;
    readonly mode: TableMode;
    readonly parts?: number;
  },
) =>
  Effect.gen(function* () {
    const { client } = yield* awsDatabase;
    const physical = yield* openDynamoTable(client, migrations.table, config);
    yield* setUpTable(migrations, physical, config);
  });

/**
 * Creates or updates a DynamoDB table at deploy.
 *
 * It moves an older version up through the migrations, and reindexes. It never
 * replaces or wipes one. `id` is Alchemy's name for the table: under another one Alchemy makes a new
 * table and deletes the old. Give what reads the table the `tableName` it
 * gives back: that deploys only once the table is ready.
 */
const setup = (
  id: string,
  migrations: Migrations,
  config: DynamoDBSetupConfig,
) =>
  Effect.gen(function* () {
    const { meta } = migrations.table;
    const { tableName, mode, parts } = config;
    yield* Effect.orDie(checkParts(parts ?? 1));
    const versions = yield* versionsOf(migrations);
    const check = yield* TableCheck(`${id}SnapshotCheck`, {
      tableName,
      mode,
      ...versions.at(-1)!,
      older: versions.slice(0, -1),
    });
    const table = yield* DynamoDBResource.Table(id, {
      ...tableProps(DynamoDBAdapter.getTableDefinition({ meta }), tableName),
      tableName: check.tableName,
    });
    const run = Action(
      'StdToolkit.DynamoDB.Setup',
      (input: DynamoDBSetupInput) =>
        setUpDeployedTable(migrations, {
          ...input,
          ...(parts === undefined ? {} : { parts }),
        }).pipe(Effect.as({ tableName: input.tableName })),
    );
    const done = yield* run(`${id}Setup`, {
      tableName: table.tableName,
      mode,
      versions,
    });
    return { table, tableName: done.tableName };
  });

export const DynamoDB = { setup } as const;
