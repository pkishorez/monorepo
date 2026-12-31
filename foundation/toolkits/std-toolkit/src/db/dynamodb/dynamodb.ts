import { Effect, type Layer } from 'effect';
import {
  openVersion,
  setUpTable,
  type Migrations,
  type PhysicalTable,
  type SetupFailure,
} from '../migrations/index.js';
import {
  contractLayer,
  OperationFailure,
  SetupRefused,
  splitVersionedName,
  type StdTableMeta,
  type StdTableService,
  type TableDefinition,
  type TableMode,
} from '../std-table/index.js';
import {
  makeDynamoDBClient,
  type DynamoDBClient,
  type DynamoDBCredentialsInput,
} from './shared/client/index.js';
import {
  DynamoDBNativeError,
  describeDynamoTable,
  ensureDynamoTable,
  getTableDefinition,
  type DynamoIndexKeys,
  type DynamoTableKeys,
} from './setup/index.js';
import { makeTableContract } from './table/index.js';

export interface DynamoDBDatabaseConfig {
  readonly region: string;
  readonly credentials: DynamoDBCredentialsInput;
  readonly endpoint?: string;
}

/** One account and region, or a DynamoDB Local. */
export interface DynamoDBDatabase {
  readonly client: DynamoDBClient;
}

/** Where a table is kept. */
export interface DynamoDBConfig {
  readonly database: DynamoDBDatabase;
  /** The physical table's name, the same in setup and layer. */
  readonly tableName: string;
}

export interface DynamoDBSetupConfig extends DynamoDBConfig {
  /** Required: whether this table's data must survive every schema change. */
  readonly mode: TableMode;
  /**
   * How many readers a migration splits the table over.
   *
   * Defaults to 1. Raise it for a table of many GB.
   */
  readonly parts?: number;
}

type DynamoTable<Name extends string = string> = Pick<
  TableDefinition<Name>,
  'logicalName' | 'primary' | 'localSecondaryIndexes' | 'globalSecondaryIndexes'
>;

interface TableSource<Name extends string> {
  readonly meta: Pick<StdTableMeta<Name>, keyof DynamoTable>;
}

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

export const checkParts = (parts: number) =>
  Number.isInteger(parts) && parts > 0
    ? Effect.succeed(parts)
    : Effect.fail(
        new OperationFailure({
          cause: new Error(
            `std-toolkit: parts must be a whole number from 1 up, and is ${parts}`,
          ),
        }),
      );

export const openDynamoTable = (
  client: DynamoDBClient,
  { meta }: TableSource<string>,
  config: { readonly tableName: string; readonly parts?: number },
): Effect.Effect<PhysicalTable, OperationFailure | SetupRefused> =>
  Effect.gen(function* () {
    const { tableName } = config;
    const { name } = splitVersionedName(meta.logicalName);
    const parts = yield* checkParts(config.parts ?? 1);
    const live = yield* describeDynamoTable(client, tableName).pipe(
      Effect.mapError((cause) => new OperationFailure({ cause })),
    );
    return {
      contract: makeTableContract(client, meta, tableName),
      snapshot: makeTableContract(
        client,
        {
          primary: meta.primary,
          localSecondaryIndexes: {},
          globalSecondaryIndexes: {},
        },
        tableName,
      ),
      reconcile:
        live !== undefined && sameKeys(live, meta)
          ? Effect.void
          : Effect.fail(new SetupRefused(name, 'keys-differ')),
      wipe: () => Effect.fail(new SetupRefused(name, 'replaces-table')),
      parts,
    };
  });

/**
 * Opens an account and region.
 *
 * Nothing connects until it is used.
 */
const database = (config: DynamoDBDatabaseConfig): DynamoDBDatabase => ({
  client: makeDynamoDBClient(config),
});

/**
 * Prepares the table: makes it when it is missing, moves an older version up
 * through the migrations, and reindexes.
 *
 * It refuses a table whose keys or indexes differ from the code's, and never
 * wipes one. For a deployed table use `DynamoDB.setup` in
 * `@kestack/std-toolkit/alchemy`, which can add an index.
 */
const setup = (
  migrations: Migrations,
  config: DynamoDBSetupConfig,
): Effect.Effect<void, SetupFailure> =>
  Effect.gen(function* () {
    const { table } = migrations;
    const {
      database: { client },
      tableName,
    } = config;
    yield* ensureDynamoTable(client, table.meta, tableName).pipe(
      Effect.mapError((cause) => new OperationFailure({ cause })),
    );
    const physical = yield* openDynamoTable(client, table, {
      tableName,
      ...(config.parts === undefined ? {} : { parts: config.parts }),
    });
    yield* physical.reconcile;
    yield* setUpTable(migrations, physical, config);
  }).pipe(
    Effect.mapError((cause) =>
      cause._tag === 'ConditionFailure'
        ? new OperationFailure({ cause })
        : cause,
    ),
  );

/**
 * Reads and writes a table that is set up.
 *
 * It never changes the table's schema, and nothing connects until it is used.
 */
const layer = <Name extends string>(
  table: TableSource<Name>,
  config: DynamoDBConfig,
): Layer.Layer<StdTableService<Name>> =>
  contractLayer(
    table.meta.logicalName,
    openVersion(
      makeTableContract(config.database.client, table.meta, config.tableName),
      table.meta,
    ),
  );

/** One physical table, by name. */
export interface DynamoDBTableConfig {
  readonly database: DynamoDBDatabase;
  readonly tableName: string;
}

/** Deletes the physical table and everything in it. */
const deleteTable = ({
  database: { client },
  tableName,
}: DynamoDBTableConfig): Effect.Effect<void, DynamoDBNativeError> =>
  client.deleteTable({ TableName: tableName }).pipe(
    Effect.asVoid,
    Effect.mapError(
      (cause) => new DynamoDBNativeError({ operation: 'teardown', cause }),
    ),
  );

/**
 * Adapter-native: the keys the physical table has, read from DynamoDB itself;
 * `undefined` when it does not exist.
 */
const describeTable = ({
  database: { client },
  tableName,
}: DynamoDBTableConfig): Effect.Effect<
  DynamoTableKeys | undefined,
  DynamoDBNativeError
> => describeDynamoTable(client, tableName);

export const DynamoDB = {
  database,
  setup,
  layer,
  deleteTable,
  describeTable,
  getTableDefinition,
} as const;
