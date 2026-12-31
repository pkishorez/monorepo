import { Clock, Effect } from 'effect';
import {
  OperationFailure,
  SetupRefused,
  type ContractFailure,
  type StdTableContract,
} from '../../std-table/index.js';
import {
  lastDone,
  nextRunId,
  NOTHING_COUNTED,
  readRuns,
  writeMigrationRow,
  type MigrationRow,
} from '../shared/versions/index.js';

const BEAT = '15 seconds';

const LEASE_MILLIS = 60_000;

const HELD_MILLIS = 45_000;

export interface Run {
  readonly id: string;
  readonly holding: (contract: StdTableContract) => StdTableContract;
}

export const asOnlyRun = <E, R>(
  contract: StdTableContract,
  about: { readonly name: string; readonly from: number; readonly to: number },
  work: (run: Run) => Effect.Effect<void, E, R>,
): Effect.Effect<void, E | ContractFailure | SetupRefused, R> =>
  Effect.gen(function* () {
    const refused = Effect.fail(
      new SetupRefused(about.name, 'already-running'),
    );
    const runs = yield* readRuns(contract);
    if ((lastDone(runs) ?? 1) !== about.from) return yield* refused;
    const last = runs.at(-1);
    const now = yield* Clock.currentTimeMillis;
    if (last?.row.status === 'running') {
      if (now - last.row.aliveAt < LEASE_MILLIS) return yield* refused;
      yield* writeMigrationRow(
        contract,
        { ...last.row, status: 'failed', errors: ['It stopped halfway'] },
        { kind: 'updated', value: last.version },
      ).pipe(Effect.catchTag('ConditionFailure', () => refused));
    }
    const row: MigrationRow = {
      id: nextRunId(runs),
      part: null,
      from: about.from,
      to: about.to,
      status: 'running',
      aliveAt: now,
      ...NOTHING_COUNTED,
    };
    let version = yield* writeMigrationRow(contract, row, {
      kind: 'not-exists',
    }).pipe(Effect.catchTag('ConditionFailure', () => refused));
    let aliveAt = now;
    const mark = (change: Partial<MigrationRow>) =>
      Effect.gen(function* () {
        const at = yield* Clock.currentTimeMillis;
        version = yield* writeMigrationRow(
          contract,
          { ...row, aliveAt: at, ...change },
          { kind: 'updated', value: version },
        );
        aliveAt = at;
      }).pipe(
        Effect.uninterruptible,
        Effect.catchTag('ConditionFailure', () => refused),
      );
    const beating = Effect.sleep(BEAT).pipe(
      Effect.andThen(mark({})),
      Effect.forever,
    );
    const held = Effect.flatMap(Clock.currentTimeMillis, (at) =>
      at - aliveAt < HELD_MILLIS
        ? Effect.void
        : Effect.fail(
            new OperationFailure({
              cause: new Error(
                `Setup of table "${about.name}" stood still for too long, and another may have taken over`,
              ),
            }),
          ),
    );
    const holding = (over: StdTableContract): StdTableContract => ({
      ...over,
      writeItem: (put) => Effect.andThen(held, over.writeItem(put)),
      transactWriteItems: (items) =>
        Effect.andThen(held, over.transactWriteItems(items)),
      hardDeleteItem: (key) => Effect.andThen(held, over.hardDeleteItem(key)),
      hardDeleteEntityItems: (entity) =>
        Effect.andThen(held, over.hardDeleteEntityItems(entity)),
      hardDeleteAllItems: () => Effect.andThen(held, over.hardDeleteAllItems()),
    });
    yield* Effect.raceFirst(work({ id: row.id, holding }), beating).pipe(
      Effect.tapCause(() => Effect.ignore(mark({ status: 'failed' }))),
    );
    yield* mark({ status: 'done' });
  });
