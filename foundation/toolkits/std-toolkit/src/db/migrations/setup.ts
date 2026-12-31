import { Effect } from 'effect';
import type {
  TableSnapshot,
  TableSource as SnapshotSource,
} from '../../snapshot/index.js';
import {
  assertEntitiesComplete,
  captureTable,
  OperationFailure,
  hasStoredItems,
  decodeStoredSnapshot,
  readStoredSnapshot,
  recordedSnapshot,
  SetupRefused,
  SnapshotEntities,
  snapshotHash,
  splitVersionedName,
  storedMode,
  tableHasRows,
  type StdTableContract,
  type TableMode,
} from '../std-table/index.js';
import type { Migrations } from './migrations.js';
import {
  planTableSnapshot,
  prepareVersion,
  readForCheck,
  type PhysicalTable,
} from './prepare/index.js';
import { asOnlyRun, MigrationFailed, runStep } from './run/index.js';
import {
  checkStep,
  type AnyStep,
  type VersionTable,
} from './shared/steps/index.js';
import {
  deleteEntities,
  liveVersion,
  MIGRATION_ENTITY,
  recordFirstVersion,
  versionContract,
  versionOfRow,
} from './shared/versions/index.js';

export type SetupFailure = OperationFailure | SetupRefused | MigrationFailed;

const NO_INDEXES = { globalSecondaryIndexes: {} };

const asFailure = (cause: unknown): SetupFailure =>
  cause instanceof SetupRefused ||
  cause instanceof MigrationFailed ||
  cause instanceof OperationFailure
    ? cause
    : new OperationFailure({ cause });

interface TableOptions {
  readonly mode: TableMode;
  readonly name: string;
}

const prepare = (
  table: VersionTable,
  physical: PhysicalTable,
  { mode, name }: TableOptions,
) => {
  const { version } = splitVersionedName(table.meta.logicalName);
  return prepareVersion(table, {
    mode,
    name,
    contract: versionContract(physical.contract, table.meta, version),
    snapshot: versionContract(physical.snapshot, NO_INDEXES, version),
    reconcile: physical.reconcile,
    wipe: (updated) =>
      physical.wipe({ entity: snapshotEntity(version), updated }),
  });
};

const snapshotEntity = (version: number) =>
  version === 1
    ? SnapshotEntities.snapshot.name
    : `__v${version}#${SnapshotEntities.snapshot.name}`;

const sameTable = (left: VersionTable, right: VersionTable) =>
  Effect.map(
    Effect.all(
      [left, right].map((table) =>
        snapshotHash(captureTable(table as unknown as SnapshotSource)),
      ),
    ),
    ([one, other]) => one === other,
  );

export const loadSteps = (
  { table, steps }: Migrations,
  live = splitVersionedName(table.meta.logicalName).version -
    Object.keys(steps).length,
): Effect.Effect<readonly AnyStep[], SetupRefused | OperationFailure> =>
  Effect.gen(function* () {
    const { name, version } = splitVersionedName(table.meta.logicalName);
    const loaded: AnyStep[] = [];
    for (let from = live; from < version; from++) {
      const load = steps[`v${from}`];
      if (load === undefined)
        return yield* Effect.fail(
          new SetupRefused(name, 'unsupported-version'),
        );
      const step = yield* Effect.tryPromise({
        try: async () => (await load()).default as unknown as AnyStep,
        catch: (cause) => new OperationFailure({ cause }),
      });
      yield* Effect.try({
        try: () => checkStep(step),
        catch: (cause) => new OperationFailure({ cause }),
      });
      if (splitVersionedName(step.from.meta.logicalName).version !== from)
        return yield* Effect.fail(
          new OperationFailure({
            cause: new Error(`The step under v${from} starts elsewhere`),
          }),
        );
      loaded.push(step);
    }
    const ends = [...loaded.slice(1).map(({ from }) => from), table];
    for (const [at, step] of loaded.entries())
      if (!(yield* sameTable(step.to, ends[at]!)))
        return yield* Effect.fail(
          new OperationFailure({
            cause: new Error(
              `Table "${name}": the step from v${live + at} ends on another v${live + at + 1} than the next one starts from. Both must import the same table.`,
            ),
          }),
        );
    return loaded;
  });

const deleteVersions = (
  contract: StdTableContract,
  which: (version: number) => boolean,
) =>
  deleteEntities(
    contract,
    (entity) => entity !== MIGRATION_ENTITY && which(versionOfRow(entity)),
  );

const migrate = (
  migrations: Migrations,
  physical: PhysicalTable,
  live: number,
  options: TableOptions,
) =>
  Effect.gen(function* () {
    const steps = yield* loadSteps(migrations, live);
    const { version } = splitVersionedName(migrations.table.meta.logicalName);
    yield* asOnlyRun(
      physical.snapshot,
      { name: options.name, from: live, to: version },
      ({ id: runId, holding }) =>
        Effect.gen(function* () {
          const records = holding(physical.snapshot);
          const contract = holding(physical.contract);
          const held: PhysicalTable = {
            ...physical,
            contract,
            snapshot: records,
            wipe: () => Effect.fail(new SetupRefused(options.name, 'breaking')),
          };
          yield* prepare(steps[0]!.from, held, options);
          yield* deleteVersions(records, (each) => each !== live);
          for (const [at, step] of steps.entries()) {
            const from = live + at;
            yield* prepare(step.to, held, options);
            yield* runStep(step, {
              runId,
              parts: physical.parts ?? 1,
              records,
              from: versionContract(contract, step.from.meta, from),
              to: versionContract(contract, step.to.meta, from + 1),
            });
            if (from !== live)
              yield* deleteVersions(records, (each) => each === from);
          }
        }),
    );
    yield* Effect.logInfo(
      `std-toolkit: table "${options.name}" is on v${version}`,
    );
  });

export interface SetupOptions {
  readonly mode: TableMode;
}

export const setUpTable = (
  migrations: Migrations,
  physical: PhysicalTable,
  { mode }: SetupOptions,
): Effect.Effect<void, SetupFailure> =>
  Effect.gen(function* () {
    const { table } = migrations;
    const { name, version } = splitVersionedName(table.meta.logicalName);
    const options = { mode, name };
    const contract = physical.snapshot;
    assertEntitiesComplete(table);
    const live = yield* liveVersion(contract);
    if (live !== null && live !== version) {
      if (mode === 'disposable') {
        const kept = yield* readStoredSnapshot(
          versionContract(contract, NO_INDEXES, live),
        );
        const record = recordedSnapshot(kept);
        const isDisposable =
          record === null
            ? !hasStoredItems(kept)
            : storedMode(record) === 'disposable';
        if (!isDisposable)
          return yield* Effect.fail(new SetupRefused(name, 'mode-change'));
        yield* physical.wipe({
          entity: snapshotEntity(live),
          updated: kept.snapshot?.meta._u,
        });
        yield* Effect.logWarning(
          `std-toolkit: wiped disposable table "${name}": it was on v${live}, and the code is on v${version}`,
        );
      } else if (live > version)
        return yield* Effect.fail(new SetupRefused(name, 'newer-version'));
      else return yield* migrate(migrations, physical, live, options);
    }
    yield* prepare(table, physical, options);
    if (version > 1) yield* recordFirstVersion(contract, { name, version });
  }).pipe(Effect.mapError(asFailure));

export interface CheckedVersion {
  readonly version: number;
  readonly snapshot: TableSnapshot;
  readonly localIndexOrder: readonly string[];
}

export const checkTable = (
  contract: StdTableContract,
  options: {
    readonly name: string;
    readonly mode: TableMode;
    readonly versions: readonly CheckedVersion[];
  },
): Effect.Effect<void, SetupFailure> =>
  Effect.gen(function* () {
    const { name, mode, versions } = options;
    const live = yield* liveVersion(contract);
    if (live === null) return;
    const version = versions.at(-1)?.version ?? 1;
    if (live > version)
      return yield* Effect.fail(new SetupRefused(name, 'newer-version'));
    if (live < version && mode === 'disposable')
      return yield* Effect.fail(new SetupRefused(name, 'replaces-table'));
    const from = versions.find((each) => each.version === live);
    if (from === undefined)
      return yield* Effect.fail(new SetupRefused(name, 'unsupported-version'));
    const own = versionContract(contract, NO_INDEXES, live);
    const { current, stored } = yield* readForCheck(
      own,
      from.snapshot,
      mode,
      from.localIndexOrder,
    );
    if (current) return;
    const plan = yield* planTableSnapshot({
      stored,
      current: from.snapshot,
      mode,
      hasRows: tableHasRows(own),
    });
    if (plan.kind === 'wipe')
      return yield* Effect.fail(
        new SetupRefused(name, 'replaces-table', plan.changes),
      );
    const kept = yield* decodeStoredSnapshot(stored);
    const order = kept?.snapshot.localSecondaryIndexes.map(
      (index) => index.name,
    );
    if (order !== undefined && order.join() !== from.localIndexOrder.join())
      return yield* Effect.fail(new SetupRefused(name, 'replaces-table'));
  }).pipe(Effect.mapError(asFailure));
