import { Effect, Stream } from 'effect';
import type { TableSource as SnapshotSource } from '../../../snapshot/index.js';
import {
  captureTable,
  ConditionFailure,
  contractLayer,
  OperationFailure,
  SetupRefused,
  StdTable,
  type ContractFailure,
  type StdTableContract,
  type StdTableMeta,
  type StoredSnapshot,
  type TableMode,
} from '../../std-table/index.js';
import { checkTableSnapshot, type TableSnapshotPlan } from './check.js';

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

/** The snapshot row a wipe expects, so that two setups never both wipe. */
export interface WipeGuard {
  readonly entity: string;
  /** Its `_u`, or undefined when the table must hold no such row. */
  readonly updated: string | undefined;
}

export interface PhysicalTable {
  /** Every row, with the indexes the code declares. */
  readonly contract: StdTableContract;
  /** Every row, with no index: it works before the indexes exist. */
  readonly snapshot: StdTableContract;
  /** Makes the indexes the table lacks. */
  readonly reconcile: Effect.Effect<void, ContractFailure | SetupRefused>;
  /** Empties the table, std-toolkit's own rows included. */
  readonly wipe: (
    guard: WipeGuard,
  ) => Effect.Effect<void, ContractFailure | SetupRefused>;
  /** How many readers a migration splits the table over: 1 when left out. */
  readonly parts?: number;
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
  name: string,
) =>
  Effect.gen(function* () {
    for (let pass = 1; ; pass++) {
      let conflicts = 0;
      yield* Stream.runForEach(StdTable.scan(table), (item) =>
        StdTable.drift(table, item).pipe(
          Effect.flatMap(({ drifted, currentForm }) =>
            drifted
              ? StdTable.reindex(table, { ...item, keys: currentForm.keys })
              : Effect.void,
          ),
          Effect.catchIf(isReindexConflict, () =>
            Effect.sync(() => void conflicts++),
          ),
        ),
      );
      if (conflicts === 0) return;
      if (pass === PASSES)
        return yield* Effect.fail(
          new Error(`Table "${name}" kept changing while it was reindexed`),
        );
    }
  }).pipe(
    Effect.provide(
      contractLayer(table.meta.logicalName, {
        ...contract,
        scanItems: (request) =>
          contract.scanItems({ ...request, consistent: true }),
      }),
    ),
  );

const reindexTable = <Name extends string>(
  table: StorageTable<Name>,
  options: {
    readonly contract: StdTableContract;
    readonly name: string;
    readonly mode: TableMode;
    readonly wipe: Effect.Effect<void, unknown>;
  },
): Effect.Effect<void, unknown> => {
  const reindexed = reindexAll(table, options.contract, options.name);
  if (options.mode === 'persistent') return reindexed;
  return reindexed.pipe(
    Effect.catch(() =>
      Effect.logWarning(
        `std-toolkit: wiped disposable table "${options.name}": its rows could not be reindexed`,
      ).pipe(Effect.andThen(options.wipe)),
    ),
  );
};

const isReindexed = (plan: TableSnapshotPlan) =>
  (plan.kind === 'apply' && plan.reindex) ||
  (plan.kind === 'first' && plan.adopted);

const toSetupError = (cause: unknown): OperationFailure | SetupRefused =>
  cause instanceof SetupRefused || cause instanceof OperationFailure
    ? cause
    : new OperationFailure({ cause });

export const prepareVersion = <Name extends string>(
  table: StorageTable<Name>,
  options: {
    readonly mode: TableMode;
    readonly name: string;
    readonly contract: StdTableContract;
    readonly snapshot: StdTableContract;
    readonly reconcile: PhysicalTable['reconcile'];
    readonly wipe: (
      updated: string | undefined,
    ) => ReturnType<PhysicalTable['wipe']>;
  },
): Effect.Effect<void, OperationFailure | SetupRefused> => {
  const { name, mode } = options;
  const wipe = (stored: StoredSnapshot) =>
    options.wipe(stored.snapshot?.meta._u);
  return checkTableSnapshot<unknown>({
    contract: options.snapshot,
    snapshot: captureTable(table as unknown as SnapshotSource),
    mode,
    localIndexOrder: Object.keys(table.meta.localSecondaryIndexes),
    wipe,
    prepare: (plan, stored) =>
      Effect.gen(function* () {
        yield* options.reconcile;
        if (!isReindexed(plan)) return;
        yield* reindexTable(table, {
          contract: options.contract,
          name,
          mode,
          wipe: wipe(stored),
        });
      }),
  }).pipe(
    Effect.asVoid,
    Effect.mapError((cause) =>
      cause instanceof ConditionFailure
        ? new Error(`Setup of table "${name}" kept racing another setup`)
        : cause,
    ),
    Effect.mapError(toSetupError),
  );
};
