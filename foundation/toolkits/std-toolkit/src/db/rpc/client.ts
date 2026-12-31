import { Effect, Layer } from 'effect';
import {
  openVersion,
  setUpTable,
  type Migrations,
  type SetupFailure,
} from '../migrations/index.js';
import {
  ConditionFailure,
  contractLayer,
  OperationFailure,
  splitVersionedName,
  type StdTableContract,
  type StdTableMeta,
  type StdTableService,
  type TableMode,
} from '../std-table/index.js';
import type { Client, Failure } from './group.js';
import type { RpcClientError } from 'effect/rpc';

interface TableSource<Name extends string> {
  readonly meta: Pick<
    StdTableMeta<Name>,
    | 'logicalName'
    | 'primary'
    | 'localSecondaryIndexes'
    | 'globalSecondaryIndexes'
  >;
}

const failure = (error: Failure | RpcClientError.RpcClientError) =>
  error._tag === 'ConditionFailure'
    ? new ConditionFailure(error.outcomes ? { outcomes: error.outcomes } : {})
    : new OperationFailure({ cause: error });

const contract = (
  client: Client,
  name: string,
  snapshot: boolean,
): StdTableContract => {
  const table = { name, snapshot };
  return {
    getItem: (key, options) =>
      client['StdTable.GetItem']({ ...table, key, ...options }).pipe(
        Effect.mapError(failure),
      ),
    queryItems: (query) =>
      client['StdTable.QueryItems']({ ...table, query }).pipe(
        Effect.mapError(failure),
      ),
    scanItems: (scan) =>
      client['StdTable.ScanItems']({ ...table, scan }).pipe(
        Effect.mapError(failure),
      ),
    writeItem: (put) =>
      client['StdTable.WriteItem']({ ...table, put }).pipe(
        Effect.mapError(failure),
      ),
    transactWriteItems: (items) =>
      client['StdTable.TransactWriteItems']({ ...table, items }).pipe(
        Effect.mapError(failure),
      ),
    hardDeleteItem: (key) =>
      client['StdTable.HardDeleteItem']({ ...table, key }).pipe(
        Effect.mapError(failure),
      ),
    hardDeleteEntityItems: (entity) =>
      client['StdTable.HardDeleteEntityItems']({ ...table, entity }).pipe(
        Effect.mapError(failure),
      ),
    hardDeleteAllItems: () =>
      client['StdTable.HardDeleteAllItems'](table).pipe(
        Effect.mapError(failure),
      ),
  };
};

export interface RpcConfig {
  readonly client: Client;
  /** The table's name on the other side, the same in setup and layer. */
  readonly tableName: string;
}

export interface RpcSetupConfig extends RpcConfig {
  /** Required: whether this table's data must survive every schema change. */
  readonly mode: TableMode;
}

const open = (
  { client, tableName }: RpcConfig,
  { meta }: TableSource<string>,
) => {
  const { version } = splitVersionedName(meta.logicalName);
  const { primary, localSecondaryIndexes, globalSecondaryIndexes } = meta;
  return client['StdTable.Open']({
    logicalName: tableName,
    version,
    primary,
    localSecondaryIndexes,
    globalSecondaryIndexes,
  }).pipe(Effect.mapError((cause) => new OperationFailure({ cause })));
};

/**
 * Prepares the table on the other side, from this side's migrations.
 *
 * It does nothing where the host prepares the table itself.
 */
export const setup = (
  migrations: Migrations,
  config: RpcSetupConfig,
): Effect.Effect<void, SetupFailure> =>
  Effect.gen(function* () {
    const { table } = migrations;
    const { client, tableName: name } = config;
    if ((yield* open(config, table)) === 'prepared') return;
    yield* setUpTable(
      migrations,
      {
        contract: contract(client, name, false),
        snapshot: contract(client, name, true),
        reconcile: client['StdTable.Reconcile']({ name }).pipe(
          Effect.mapError(failure),
        ),
        wipe: ({ entity, updated }) =>
          client['StdTable.Wipe']({
            name,
            entity,
            expected: updated ?? null,
          }).pipe(Effect.mapError(failure)),
      },
      config,
    );
  });

/** Reads and writes a table that is set up on the other side. */
export const layer = <Name extends string>(
  table: TableSource<Name>,
  config: RpcConfig,
): Layer.Layer<StdTableService<Name>, OperationFailure> =>
  Layer.unwrap(
    Effect.map(open(config, table), (kind) => {
      const { logicalName } = table.meta;
      const rows = contract(config.client, config.tableName, false);
      return contractLayer(
        logicalName,
        kind === 'prepared' ? rows : openVersion(rows, table.meta),
      );
    }),
  );
