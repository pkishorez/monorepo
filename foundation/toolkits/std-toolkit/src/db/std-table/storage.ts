import { Effect, Stream } from 'effect';
import type { TableSource as SnapshotSource } from '../../snapshot/index.js';
import {
  ConditionFailure,
  OperationFailure,
  contractLayer,
  type StdTableContract,
  type ContractFailure,
} from './shared/table-contract/index.js';
import {
  captureTable,
  checkTableSnapshot,
  SetupRefused,
  type BackfillChoice,
  type StoredSnapshot,
  type TableMode,
} from './shared/table-snapshot/index.js';
import { StdTable, type StdTableMeta } from './table/index.js';

export interface StorageTable<Name extends string> {
  readonly meta: Pick<
    StdTableMeta<Name>,
    | 'logicalName'
    | 'primary'
    | 'localSecondaryIndexes'
    | 'globalSecondaryIndexes'
    | 'entities'
  >;
}
export type TableLayout = Omit<StorageTable<string>['meta'], 'entities'>;

export interface PhysicalTable {
  readonly contract: StdTableContract;
  readonly snapshot: StdTableContract;
  readonly reconcile: Effect.Effect<void, ContractFailure>;
  readonly wipe: (
    expected: string | undefined,
  ) => Effect.Effect<void, ContractFailure>;
}

export interface TableStorage {
  readonly open: (
    layout: TableLayout,
  ) => Effect.Effect<PhysicalTable, OperationFailure>;
}

const isReindexConflict = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'reason' in error &&
  (error.reason as { _tag?: string } | undefined)?._tag === 'ReindexConflict';

const PASSES = 5;

const reindexAll = <Name extends string>(
  table: StorageTable<Name>,
  contract: StdTableContract,
  storeName: string,
) =>
  Effect.gen(function* () {
    for (let pass = 1; ; pass++) {
      let conflicts = 0;
      yield* Stream.runForEach(StdTable.scan(table), (item) =>
        StdTable.drift(table, item).pipe(
          Effect.flatMap(({ drifted, currentForm }) =>
            drifted ? StdTable.reindex(table, currentForm) : Effect.void,
          ),
          Effect.catchIf(isReindexConflict, () =>
            Effect.sync(() => void conflicts++),
          ),
        ),
      );
      if (conflicts === 0) return;
      if (pass === PASSES)
        return yield* Effect.fail(
          new Error(
            `Store "${storeName}" kept changing while it was reindexed`,
          ),
        );
    }
  }).pipe(Effect.provide(contractLayer(table.meta.logicalName, contract)));

const toSetupError = (cause: unknown): OperationFailure | SetupRefused =>
  cause instanceof SetupRefused || cause instanceof OperationFailure
    ? cause
    : new OperationFailure({ cause });

export const prepareTable = <Name extends string>(
  table: StorageTable<Name>,
  config: { readonly mode: TableMode; readonly onBackfill?: BackfillChoice },
  storage: PhysicalTable,
  storeName: string,
): Effect.Effect<void, OperationFailure | SetupRefused> =>
  Effect.gen(function* () {
    const meta = table.meta;

    const snapshot = captureTable(table as unknown as SnapshotSource);

    const wipe = (stored: StoredSnapshot) =>
      storage.wipe(stored.snapshot?.meta._u);
    yield* checkTableSnapshot<unknown>({
      contract: storage.snapshot,
      snapshot,
      mode: config.mode,
      localIndexOrder: Object.keys(meta.localSecondaryIndexes),
      backfill:
        config.mode === 'persistent'
          ? 'reindex'
          : (config.onBackfill ?? 'reindex'),
      wipe,
      prepare: (plan, stored) =>
        Effect.gen(function* () {
          yield* storage.reconcile;
          if (plan.kind !== 'apply' || plan.backfill.length === 0) return;
          const reindexed = reindexAll(table, storage.contract, storeName);
          if (config.mode === 'persistent') return yield* reindexed;
          const result = yield* Effect.result(reindexed);
          if (result._tag === 'Failure') {
            yield* Effect.logWarning(
              `std-toolkit: wiped disposable store "${storeName}": its rows could not be reindexed`,
            );
            yield* wipe(stored);
          }
        }),
    }).pipe(
      Effect.mapError((cause) =>
        cause instanceof ConditionFailure
          ? new OperationFailure({
              cause: new Error(
                `Table setup for Store "${storeName}" kept racing another tab`,
              ),
            })
          : cause,
      ),
    );
  }).pipe(Effect.mapError(toSetupError));
