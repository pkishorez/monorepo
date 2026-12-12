import { Effect } from 'effect';
import {
  TableSnapshot,
  type SnapshotChange,
} from '../../../../snapshot/index.js';
import {
  ConditionFailure,
  type ContractFailure,
  type StdTableContract,
} from '../table-contract/index.js';
import {
  SetupRefused,
  type BackfillChoice,
  type TableMode,
} from './refusal.js';
import { isCurrent, snapshotHash } from './hash.js';
import { joinTableSnapshot, splitTableSnapshot } from './split.js';
import {
  decodeStoredItems,
  hasStoredItems,
  readSnapshotRecord,
  readStoredSnapshot,
  recordedSnapshot,
  storedMode,
  tableHasRows,
  writeTableSnapshot,
  type StoredSnapshot,
} from './stored.js';

export type TableSnapshotPlan =
  | { readonly kind: 'first'; readonly adopted: boolean }
  | { readonly kind: 'unchanged' }
  | {
      readonly kind: 'apply';
      readonly backfill: readonly SnapshotChange[];
    }
  | { readonly kind: 'wipe'; readonly changes: readonly SnapshotChange[] };

export interface PlanOptions<E, R> {
  readonly stored: StoredSnapshot;
  readonly current: TableSnapshot;
  readonly mode: TableMode;
  readonly hasRows: Effect.Effect<boolean, E, R>;
  readonly backfill?: BackfillChoice | 'keep';
}

const isRejected = ({ impact }: SnapshotChange) =>
  impact === 'breaking' || impact === 'unverifiable';

const requireMode = (table: string, mode: unknown) =>
  mode === 'persistent' || mode === 'disposable'
    ? Effect.void
    : Effect.die(
        new Error(
          `std-toolkit: table "${table}" has no mode. Declare it 'persistent' or 'disposable'.`,
        ),
      );

export const planTableSnapshot = <E, R>(
  options: PlanOptions<E, R>,
): Effect.Effect<TableSnapshotPlan, SetupRefused | E, R> =>
  Effect.gen(function* () {
    const { stored, current, mode } = options;
    const name = current.logicalName;
    yield* requireMode(name, mode);
    if (!hasStoredItems(stored)) {
      const rows = yield* options.hasRows;
      if (!rows) {
        yield* Effect.logInfo(
          `std-toolkit: recorded the first snapshot of ${mode} table "${name}"`,
        );
        return { kind: 'first', adopted: false };
      }
      if (mode === 'persistent') {
        yield* Effect.logInfo(
          `std-toolkit: persistent table "${name}" had rows but no snapshot; kept them under the current one`,
        );
        return { kind: 'first', adopted: true };
      }
      return { kind: 'wipe', changes: [] };
    }
    const record = recordedSnapshot(stored);
    const previousMode = record === null ? undefined : storedMode(record);
    if (previousMode === 'persistent' && mode === 'disposable')
      return yield* Effect.fail(new SetupRefused(name, 'mode-change'));

    const dataIsDisposable = previousMode === 'disposable';
    const previous = yield* decodeStoredItems(stored).pipe(
      Effect.flatMap(({ snapshot, ...rest }) =>
        joinTableSnapshot({
          ...rest,
          snapshot:
            snapshot ?? splitTableSnapshot(current, 'persistent').snapshot,
        }),
      ),
      Effect.result,
    );
    if (previous._tag === 'Failure') {
      if (!dataIsDisposable)
        return yield* Effect.fail(
          new SetupRefused(name, 'unreadable', [], previous.failure),
        );
      return { kind: 'wipe', changes: [] };
    }
    const changes = TableSnapshot.diff(previous.success.snapshot, current);
    if (changes.length === 0 && previousMode === mode)
      return { kind: 'unchanged' };
    const rejected = changes.filter(isRejected);
    const backfill = changes.filter(
      ({ impact }) => impact === 'requires-backfill',
    );
    if (rejected.length > 0) {
      if (!dataIsDisposable)
        return yield* Effect.fail(new SetupRefused(name, 'breaking', rejected));
      return { kind: 'wipe', changes: rejected };
    }
    if (backfill.length > 0) {
      const choice = options.backfill ?? (dataIsDisposable ? 'wipe' : 'keep');
      if (dataIsDisposable && choice === 'wipe')
        return { kind: 'wipe', changes: backfill };
      if (choice !== 'reindex')
        yield* Effect.logWarning(
          `std-toolkit: table "${name}" has changes that need a backfill. Rows stored before them are missing from the new access patterns until they are reindexed:\n${TableSnapshot.renderChanges(backfill)}`,
        );
    }
    return { kind: 'apply', backfill };
  });

export const readForCheck = (
  contract: StdTableContract,
  snapshot: TableSnapshot,
  mode: TableMode,
  localIndexOrder?: readonly string[],
): Effect.Effect<
  { readonly current: boolean; readonly stored: StoredSnapshot },
  ContractFailure
> =>
  Effect.gen(function* () {
    const hash = yield* snapshotHash(snapshot, localIndexOrder);
    const record = yield* readSnapshotRecord(contract);
    if (isCurrent(record, hash, mode))
      return {
        current: true,
        stored: { snapshot: record, entities: [], versions: [] },
      };
    return {
      current: false,
      stored: yield* readStoredSnapshot(contract, record),
    };
  });

export interface CheckOptions<E, R> {
  readonly contract: StdTableContract;
  readonly snapshot: TableSnapshot;
  readonly mode: TableMode;
  readonly localIndexOrder?: readonly string[];
  readonly wipe: (stored: StoredSnapshot) => Effect.Effect<void, E, R>;
  readonly hasRows?: Effect.Effect<boolean, E, R>;
  readonly backfill?: BackfillChoice | 'keep';
  readonly prepare?: (
    plan: TableSnapshotPlan,
    stored: StoredSnapshot,
  ) => Effect.Effect<void, E, R>;
}

const RETRIES = 3;

const isConditionFailure = (cause: unknown): cause is ConditionFailure =>
  cause instanceof ConditionFailure;

export const checkTableSnapshot = <E = never, R = never>(
  options: CheckOptions<E, R>,
): Effect.Effect<TableSnapshotPlan, SetupRefused | ContractFailure | E, R> => {
  const { contract, snapshot, mode } = options;
  const hasRows: Effect.Effect<boolean, E | ContractFailure, R> =
    options.hasRows ?? tableHasRows(contract);
  const attempt = Effect.gen(function* () {
    const read = yield* readForCheck(
      contract,
      snapshot,
      mode,
      options.localIndexOrder,
    );
    if (read.current) {
      const plan: TableSnapshotPlan = { kind: 'unchanged' };
      if (options.prepare !== undefined)
        yield* options.prepare(plan, read.stored);
      return plan;
    }
    let stored = read.stored;
    const plan = yield* planTableSnapshot({
      stored,
      current: snapshot,
      mode,
      hasRows,
      ...(options.backfill === undefined ? {} : { backfill: options.backfill }),
    });
    if (plan.kind === 'wipe') {
      yield* options.wipe(stored);
      yield* Effect.logWarning(
        `std-toolkit: wiped disposable table "${snapshot.logicalName}" for a change its stored rows cannot take`,
      );
      stored = yield* readStoredSnapshot(contract);
    }
    if (options.prepare !== undefined) yield* options.prepare(plan, stored);
    yield* writeTableSnapshot(
      contract,
      stored,
      snapshot,
      mode,
      options.localIndexOrder,
    );
    return plan;
  });
  const run = (
    retries: number,
  ): Effect.Effect<TableSnapshotPlan, SetupRefused | ContractFailure | E, R> =>
    attempt.pipe(
      Effect.catchIf(
        (cause) => retries > 0 && isConditionFailure(cause),
        () => run(retries - 1),
      ),
    );
  return run(RETRIES);
};
