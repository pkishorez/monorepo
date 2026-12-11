import type { Layer } from 'effect';
import { Effect } from 'effect';
import type { TableSource as SnapshotSource } from '../../snapshot/index.js';
import type { TableDefinition } from '../std-table/definition/index.js';
import {
  contractLayer,
  type ContractFailure,
  type StdTableService,
} from '../std-table/contract/index.js';
import {
  assertEntitiesComplete,
  type StdTableMeta,
} from '../std-table/table/index.js';
import {
  captureTable,
  checkTableSnapshot,
  SetupRefused,
  type TableMode,
} from '../table-snapshot/index.js';
import {
  makeDynamoDBClient,
  type DynamoDBCredentialsInput,
} from './client/index.js';
import { makeTableContract } from './table/index.js';
import {
  DynamoDBNativeError,
  describeDynamoTable,
  ensureDynamoTable,
  getTableDefinition,
  type DynamoIndexKeys,
  type DynamoTableKeys,
} from './setup/index.js';

export interface DynamoDBConfig {
  readonly tableName: string;
  readonly region: string;
  readonly credentials: DynamoDBCredentialsInput;
  readonly endpoint?: string;
}

type DynamoTable<Name extends string = string> = Pick<
  TableDefinition<Name>,
  'logicalName' | 'primary' | 'localSecondaryIndexes' | 'globalSecondaryIndexes'
>;

/** What binding a StdTable to one DynamoDB table needs. */
export interface DynamoDBBindConfig extends DynamoDBConfig {
  /** Required: whether this table's data must survive every schema change. */
  readonly mode: TableMode;
}

export interface DynamoDBBinding<Name extends string = string> {
  readonly tableName: string;
  /** Reads and writes the table. Providing it never touches the table's schema. */
  readonly layer: Layer.Layer<StdTableService<Name>>;
  /**
   * Creates the table when it is missing and waits until it is active,
   * refuses one whose keys differ from the code's, then checks the snapshot
   * the table keeps in its own internal entities (ADR 0020) and records the
   * code's. A DynamoDB table is never wiped or re-keyed here: deployed tables
   * evolve through `DynamoDB.table` in `@kestack/std-toolkit/alchemy`.
   */
  readonly setup: Effect.Effect<
    void,
    DynamoDBNativeError | SetupRefused | ContractFailure
  >;
}

/** The layer for any source with the table's topology. */
const dynamoDBLayer = <Name extends string>(
  table: DynamoTable<Name>,
  config: DynamoDBConfig,
): Layer.Layer<StdTableService<Name>> =>
  contractLayer(
    table.logicalName,
    makeTableContract(makeDynamoDBClient(config), table, config.tableName),
  );

const sameIndexes = (
  live: readonly DynamoIndexKeys[],
  code: Readonly<Record<string, { readonly pk: string; readonly sk: string }>>,
): boolean =>
  live.length === Object.keys(code).length &&
  live.every(
    (index) =>
      code[index.name]?.pk === index.pk && code[index.name]?.sk === index.sk,
  );

const sameKeys = (live: DynamoTableKeys, table: DynamoTable): boolean =>
  live.primary.pk === table.primary.pk &&
  live.primary.sk === table.primary.sk &&
  sameIndexes(live.localSecondaryIndexes, table.localSecondaryIndexes) &&
  sameIndexes(live.globalSecondaryIndexes, table.globalSecondaryIndexes);

type DynamoBindTable<Name extends string = string> = {
  readonly meta: Pick<
    StdTableMeta<Name>,
    | 'logicalName'
    | 'primary'
    | 'localSecondaryIndexes'
    | 'globalSecondaryIndexes'
    | 'entities'
  >;
};

const setUpTable = (table: DynamoBindTable, config: DynamoDBBindConfig) =>
  Effect.gen(function* () {
    assertEntitiesComplete(table);
    const meta = table.meta;
    const client = makeDynamoDBClient(config);
    yield* ensureDynamoTable(client, meta, config.tableName);
    const live = yield* describeDynamoTable(client, config.tableName);
    if (live !== undefined && !sameKeys(live, meta))
      return yield* Effect.fail(
        new SetupRefused(meta.logicalName, 'keys-differ'),
      );
    // The internal entities have no secondary keys, so the check reads and
    // writes through the primary key alone.
    yield* checkTableSnapshot({
      contract: makeTableContract(
        client,
        {
          primary: meta.primary,
          localSecondaryIndexes: {},
          globalSecondaryIndexes: {},
        },
        config.tableName,
      ),
      snapshot: captureTable(table as unknown as SnapshotSource),
      mode: config.mode,
      localIndexOrder: Object.keys(meta.localSecondaryIndexes),
      // A DynamoDB table is never wiped, so rows found with no snapshot are
      // kept under the code's, as the Alchemy deploy does.
      hasRows: Effect.succeed(false),
      backfill: 'keep',
      wipe: () =>
        Effect.fail(new SetupRefused(meta.logicalName, 'replaces-table')),
    });
  });

/** Binds a StdTable to one DynamoDB table. Nothing connects until it is used. */
const bind = <Name extends string>(
  table: DynamoBindTable<Name>,
  config: DynamoDBBindConfig,
): DynamoDBBinding<Name> => ({
  tableName: config.tableName,
  layer: dynamoDBLayer(table.meta, config),
  setup: Effect.suspend(() => setUpTable(table, config)),
});

/**
 * Adapter-native: creates the table with its full topology when it is
 * missing and waits until it is active. In production the Alchemy DynamoDB
 * target owns the table; this exists for local DynamoDB in tests and stories.
 */
const createTable = (
  table: DynamoTable | { readonly meta: DynamoTable },
  config: DynamoDBConfig,
): Effect.Effect<void, DynamoDBNativeError> =>
  ensureDynamoTable(
    makeDynamoDBClient(config),
    'meta' in table ? table.meta : table,
    config.tableName,
  );

/** Adapter-native: deletes the physical table. The counterpart of `createTable`. */
const deleteTable = (
  config: DynamoDBConfig,
): Effect.Effect<void, DynamoDBNativeError> =>
  makeDynamoDBClient(config)
    .deleteTable({ TableName: config.tableName })
    .pipe(
      Effect.asVoid,
      Effect.mapError(
        (cause) => new DynamoDBNativeError({ operation: 'teardown', cause }),
      ),
    );

/**
 * Adapter-native: the keys the physical table has, read from DynamoDB itself;
 * `undefined` when it does not exist.
 */
const describeTable = (
  config: DynamoDBConfig,
): Effect.Effect<DynamoTableKeys | undefined, DynamoDBNativeError> =>
  describeDynamoTable(makeDynamoDBClient(config), config.tableName);

export const DynamoDB = {
  bind,
  createTable,
  deleteTable,
  describeTable,
  getTableDefinition,
} as const;

export {
  DynamoDBNativeError,
  type DynamoIndexKeys,
  type DynamoTableKeys,
  type DynamoTableTopology,
} from './setup/index.js';
