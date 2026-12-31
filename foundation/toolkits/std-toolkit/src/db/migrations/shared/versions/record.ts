import { Clock, Effect, Schema } from 'effect';
import { nextUlid } from '../../../../core/index.js';
import { EntityESchema } from '../../../../eschema/index.js';
import {
  deriveStorageKey,
  encodeCompositeKey,
  fromStored,
  OperationFailure,
  readSnapshotRecord,
  SetupRefused,
  tableHasRows,
  toStored,
  valueReader,
  type ContractFailure,
  type ItemCondition,
  type StdTableContract,
  type StoredItem,
  type StoredKey,
} from '../../../std-table/index.js';

const Count = Schema.Int;

const MigrationRecord = EntityESchema.make('__migration', 'id', {
  part: Schema.NullOr(Schema.Int),
  from: Schema.NullOr(Schema.Int),
  to: Schema.Int,
  status: Schema.Literals(['running', 'done', 'failed']),
  aliveAt: Schema.Int,
  read: Count,
  written: Count,
  dropped: Count,
  failed: Count,
  errors: Schema.Array(Schema.String),
}).build();

export type MigrationRow = typeof MigrationRecord.Type;

export const MIGRATION_ENTITY = MigrationRecord.name;

const PRIMARY = { pk: [], sk: [MigrationRecord.idField] };

const PAGE = 100;

export const NOTHING_COUNTED = {
  read: 0,
  written: 0,
  dropped: 0,
  failed: 0,
  errors: [] as readonly string[],
};

const broken = (cause: unknown) => new OperationFailure({ cause });

export const writeMigrationRow = (
  contract: StdTableContract,
  row: MigrationRow,
  condition?: ItemCondition,
): Effect.Effect<string, ContractFailure> =>
  Effect.gen(function* () {
    const version = yield* nextUlid;
    const { value: data } = yield* toStored(
      MigrationRecord,
      row,
      MIGRATION_ENTITY,
    ).pipe(Effect.mapError(broken));
    yield* contract.writeItem({
      item: {
        ...deriveStorageKey(MIGRATION_ENTITY, valueReader(row), PRIMARY),
        meta: { _e: MIGRATION_ENTITY, _u: version, _d: false },
        data,
        keys: {},
      },
      ...(condition === undefined ? {} : { condition }),
    });
    return version;
  });

export interface StoredRun {
  readonly row: MigrationRow;
  readonly version: string;
}

export const readRuns = (
  contract: StdTableContract,
): Effect.Effect<readonly StoredRun[], ContractFailure> =>
  Effect.gen(function* () {
    const stored: StoredItem[] = [];
    let startAfter: StoredKey | undefined;
    for (;;) {
      const { items, hasMore } = yield* contract.queryItems({
        pk: encodeCompositeKey([MIGRATION_ENTITY]),
        descending: false,
        limit: PAGE,
        consistent: true,
        ...(startAfter === undefined ? {} : { startAfter }),
      });
      stored.push(...items);
      const last = items.at(-1);
      if (!hasMore || last === undefined) break;
      startAfter = { pk: last.pk, sk: last.sk };
    }
    const rows = yield* Effect.forEach(stored, (item) =>
      fromStored(MigrationRecord, item).pipe(
        Effect.map(({ value, meta }) => ({ row: value, version: meta._u })),
        Effect.mapError(broken),
      ),
    );
    return rows.filter(({ row }) => row.part === null);
  });

export const lastDone = (runs: readonly StoredRun[]): number | null =>
  runs.findLast(({ row }) => row.status === 'done')?.row.to ?? null;

export const liveVersion = (
  contract: StdTableContract,
): Effect.Effect<number | null, ContractFailure> =>
  Effect.gen(function* () {
    const recorded = lastDone(yield* readRuns(contract));
    if (recorded !== null) return recorded;
    const used =
      (yield* readSnapshotRecord(contract)) !== null ||
      (yield* tableHasRows(contract));
    return used ? 1 : null;
  });

const runId = (number: number) => String(number).padStart(6, '0');

export const nextRunId = (runs: readonly StoredRun[]): string =>
  runId(Number(runs.at(-1)?.row.id ?? 0) + 1);

export const recordFirstVersion = (
  contract: StdTableContract,
  { name, version }: { readonly name: string; readonly version: number },
): Effect.Effect<void, ContractFailure | SetupRefused> =>
  Effect.gen(function* () {
    const runs = yield* readRuns(contract);
    const done = lastDone(runs);
    if (done === version) return;
    if (
      done !== null ||
      runs.at(-1)?.row.status === 'running' ||
      (yield* readSnapshotRecord(contract)) !== null ||
      (yield* tableHasRows(contract))
    )
      return yield* Effect.fail(new SetupRefused(name, 'already-running'));
    yield* writeMigrationRow(
      contract,
      {
        id: nextRunId(runs),
        part: null,
        from: null,
        to: version,
        status: 'done',
        aliveAt: yield* Clock.currentTimeMillis,
        ...NOTHING_COUNTED,
      },
      { kind: 'not-exists' },
    ).pipe(
      Effect.catchTag('ConditionFailure', (cause) =>
        Effect.flatMap(readRuns(contract), (after) =>
          lastDone(after) === version ? Effect.void : Effect.fail(cause),
        ),
      ),
    );
  });
