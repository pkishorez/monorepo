import { Effect, Schema } from 'effect';
import {
  type SnapshotChange,
  TableSnapshot,
} from '@kestack/std-toolkit/snapshot';
import { TABLES_FILE } from './manifest.js';

export class TablesUnreadable extends Schema.TaggedError<TablesUnreadable>()(
  'TablesUnreadable',
  { why: Schema.String },
) {
  override get message() {
    return `${TABLES_FILE} cannot be read: ${this.why}`;
  }
}

export const readTables = (
  text: string,
): Effect.Effect<ReadonlyArray<TableSnapshot>, TablesUnreadable> =>
  Effect.gen(function* () {
    const json = yield* Effect.try({
      try: () => JSON.parse(text) as unknown,
      catch: () => new TablesUnreadable({ why: 'it is not JSON' }),
    });
    if (!Array.isArray(json))
      return yield* new TablesUnreadable({ why: 'it is not a list of tables' });
    return yield* Effect.forEach(json, (table) =>
      Effect.mapError(
        TableSnapshot.parse(table),
        () =>
          new TablesUnreadable({
            why: 'a table is not a std-toolkit snapshot',
          }),
      ),
    );
  });

const isBreaking = (change: SnapshotChange) =>
  change.impact === 'breaking' || change.impact === 'unverifiable';

const editsOf = (change: SnapshotChange) =>
  change.edits.length === 0
    ? ''
    : ` (${change.edits.map(({ path }) => path.join('.')).join(', ')})`;

const breaksAgainst = (
  earlier: ReadonlyArray<TableSnapshot>,
  current: ReadonlyArray<TableSnapshot>,
) =>
  earlier.flatMap((before) => {
    const after = current.find(
      (each) => each.logicalName === before.logicalName,
    );
    if (after === undefined)
      return [`table ${before.logicalName} is no longer declared`];
    return TableSnapshot.diff(before, after)
      .filter(isBreaking)
      .map(
        (change) =>
          `table ${before.logicalName}: ${TableSnapshot.changeLabel(change)}${editsOf(change)}`,
      );
  });

export const tableBreaks = (
  earlier: ReadonlyArray<string>,
  current: string | null,
): Effect.Effect<ReadonlyArray<string>, TablesUnreadable> =>
  Effect.gen(function* () {
    const now = current === null ? [] : yield* readTables(current);
    const seen = yield* Effect.forEach(earlier, (text) =>
      Effect.orElseSucceed(readTables(text), () => []),
    );
    return [...new Set(seen.flatMap((tables) => breaksAgainst(tables, now)))];
  });
