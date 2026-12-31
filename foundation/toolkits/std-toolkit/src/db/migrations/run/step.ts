import { Clock, Effect } from 'effect';
import {
  contractLayer,
  isInternalEntity,
  OperationFailure,
  splitVersionedName,
  type ContractFailure,
  type StdTableContract,
  type StoredKey,
} from '../../std-table/index.js';
import type { AnyStep } from '../shared/steps/index.js';
import {
  writeMigrationRow,
  type MigrationRow,
} from '../shared/versions/index.js';
import { MigrationFailed } from './failure.js';
import { moveRow } from './rows.js';
import { writeRows } from './write.js';

const PAGE = 200;
const AT_ONCE = 10;
const ERRORS_KEPT = 10;
const REPORT_MILLIS = 5000;

const readOnly = () =>
  Effect.fail(
    new OperationFailure({
      cause: new Error(
        'A migration only reads the old version. Give the new rows back instead of writing them.',
      ),
    }),
  );

const lagging = (table: string, index: string) =>
  Effect.fail(
    new OperationFailure({
      cause: new Error(
        `A step cannot query the global index "${index}" of table "${table}": in DynamoDB it may still miss rows. Get rows by their key, query a local index, or scan the table.`,
      ),
    }),
  );

const oldVersion = (
  contract: StdTableContract,
  { meta }: AnyStep['from'],
): StdTableContract => ({
  getItem: (key) => contract.getItem(key, { consistent: true }),
  queryItems: (request) =>
    request.index !== undefined &&
    meta.globalSecondaryIndexes[request.index] !== undefined
      ? lagging(meta.logicalName, request.index)
      : contract.queryItems({ ...request, consistent: true }),
  scanItems: (request) => contract.scanItems({ ...request, consistent: true }),
  writeItem: readOnly,
  transactWriteItems: readOnly,
  hardDeleteItem: readOnly,
  hardDeleteEntityItems: readOnly,
  hardDeleteAllItems: readOnly,
});

type Counts = Pick<
  MigrationRow,
  'read' | 'written' | 'dropped' | 'failed' | 'errors'
>;

export const runStep = (
  step: AnyStep,
  options: {
    readonly runId: string;
    readonly parts: number;
    readonly records: StdTableContract;
    readonly from: StdTableContract;
    readonly to: StdTableContract;
  },
): Effect.Effect<void, ContractFailure | MigrationFailed> =>
  Effect.gen(function* () {
    const from = splitVersionedName(step.from.meta.logicalName);
    const to = splitVersionedName(step.to.meta.logicalName);
    const old = oldVersion(options.from, step.from);
    const move = moveRow(step);
    const label = `std-toolkit: table "${from.name}" v${from.version} → v${to.version}`;

    const runPart = (part: number) =>
      Effect.gen(function* () {
        const errors: string[] = [];
        const counts = { read: 0, written: 0, dropped: 0, failed: 0 };
        const fail = (why: string) => {
          counts.failed++;
          if (errors.length < ERRORS_KEPT) errors.push(why);
        };
        const report = (status: MigrationRow['status'], aliveAt: number) =>
          writeMigrationRow(options.records, {
            id: `${options.runId}/v${to.version}/${part}`,
            part,
            from: from.version,
            to: to.version,
            status,
            aliveAt,
            ...counts,
            errors,
          }).pipe(
            Effect.andThen(
              Effect.logInfo(
                `${label}: part ${part + 1} of ${options.parts} read ${counts.read} rows, wrote ${counts.written}, left ${counts.dropped} behind, ${counts.failed} failed`,
              ),
            ),
          );
        let reportedAt = yield* Clock.currentTimeMillis;
        let startAfter: StoredKey | undefined;
        for (;;) {
          const { items, hasMore } = yield* old.scanItems({
            limit: PAGE,
            segment: part,
            totalSegments: options.parts,
            ...(startAfter === undefined ? {} : { startAfter }),
          });
          const moved = yield* Effect.forEach(
            items.filter(({ meta }) => !isInternalEntity(meta._e)),
            move,
            { concurrency: AT_ONCE },
          );
          counts.read += moved.length;
          const rows = moved.flatMap((each) =>
            each.kind === 'rows' ? each.rows : [],
          );
          for (const each of moved) {
            if (each.kind === 'dropped') counts.dropped++;
            if (each.kind === 'failed') fail(each.why);
          }
          const clashes = yield* writeRows(options.to, rows);
          clashes.forEach(fail);
          counts.written += rows.length - clashes.length;
          const now = yield* Clock.currentTimeMillis;
          const last = items.at(-1);
          if (!hasMore || last === undefined) {
            yield* report(counts.failed === 0 ? 'done' : 'failed', now);
            return { ...counts, errors } satisfies Counts;
          }
          startAfter = { pk: last.pk, sk: last.sk };
          if (now - reportedAt >= REPORT_MILLIS) {
            reportedAt = now;
            yield* report('running', now);
          }
        }
      });

    const parts = yield* Effect.forEach(
      Array.from({ length: options.parts }, (_, part) => part),
      runPart,
      { concurrency: options.parts },
    ).pipe(Effect.provide(contractLayer(step.from.meta.logicalName, old)));
    const failed = parts.reduce((sum, part) => sum + part.failed, 0);
    if (failed > 0)
      return yield* Effect.fail(
        new MigrationFailed(
          from.name,
          from.version,
          to.version,
          failed,
          parts.flatMap(({ errors }) => errors).slice(0, ERRORS_KEPT),
        ),
      );
  });
