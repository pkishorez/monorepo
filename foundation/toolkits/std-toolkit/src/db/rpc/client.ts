import { Effect, Layer } from 'effect';
import {
  ConditionFailure,
  OperationFailure,
  assertEntitiesComplete,
  contractLayer,
  prepareTable,
} from '../std-table/index.js';
import type {
  StdTableContract,
  StorageTable,
  TableMode,
  BackfillChoice,
} from '../std-table/index.js';
import type { Client, Failure } from './group.js';
import type { RpcClientError } from 'effect/rpc';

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
  readonly mode: TableMode;
  readonly onBackfill?: BackfillChoice;
}

/** Opens the logical table using the client's entity definitions. */
export const bind = <Name extends string>(
  table: StorageTable<Name>,
  config: RpcConfig,
) => {
  const { client } = config;
  const {
    logicalName: name,
    primary,
    localSecondaryIndexes,
    globalSecondaryIndexes,
  } = table.meta;
  const rows = contract(client, name, false);
  const setup = Effect.gen(function* () {
    assertEntitiesComplete(table);
    const kind = yield* client['StdTable.Open']({
      logicalName: name,
      primary,
      localSecondaryIndexes,
      globalSecondaryIndexes,
    }).pipe(Effect.mapError((cause) => new OperationFailure({ cause })));
    if (kind === 'prepared') return;
    yield* prepareTable(
      table,
      config,
      {
        contract: rows,
        snapshot: contract(client, name, true),
        reconcile: client['StdTable.Reconcile']({ name }).pipe(
          Effect.mapError(failure),
        ),
        wipe: (expected) =>
          client['StdTable.Wipe']({ name, expected: expected ?? null }).pipe(
            Effect.mapError(failure),
          ),
      },
      name,
    );
  });
  return {
    setup,
    layer: Layer.unwrap(Effect.as(setup, contractLayer(name, rows))),
  };
};
