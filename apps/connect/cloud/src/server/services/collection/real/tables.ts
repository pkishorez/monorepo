import { Effect } from 'effect';
import { TABLES_FILE } from '@kestack/connect-plugin';
import {
  type SnapshotChange,
  TableSnapshot,
} from '@kestack/std-toolkit/snapshot';
import { UploadRefused } from '@kestack/connect/upload';

export interface UploadedTables {
  readonly text: string | null;
  readonly snapshots: ReadonlyArray<TableSnapshot>;
}

const unreadable = (why: string) =>
  new UploadRefused({ why: `Its ${TABLES_FILE} cannot be read: ${why}` });

const parsed = (text: string) =>
  Effect.gen(function* () {
    const json = yield* Effect.try({
      try: () => JSON.parse(text) as unknown,
      catch: () => unreadable('it is not JSON'),
    });
    if (!Array.isArray(json))
      return yield* unreadable('it is not a list of tables');
    return yield* Effect.forEach(json, (table) =>
      Effect.mapError(TableSnapshot.parse(table), () =>
        unreadable('a table is not a std-toolkit snapshot'),
      ),
    );
  });

export const tablesOf = (
  files: Readonly<Record<string, Uint8Array>>,
): Effect.Effect<UploadedTables, UploadRefused> => {
  const file = files[TABLES_FILE];
  if (file === undefined) return Effect.succeed({ text: null, snapshots: [] });
  const text = new TextDecoder().decode(file);
  return Effect.map(parsed(text), (snapshots) => ({ text, snapshots }));
};

const isBreaking = (change: { readonly impact: string }) =>
  change.impact === 'breaking' || change.impact === 'unverifiable';

const editsOf = (change: SnapshotChange) =>
  change.edits.length === 0
    ? ''
    : ` (${change.edits.map(({ path }) => path.join('.')).join(', ')})`;

const breaksAgainst = (
  earlier: ReadonlyArray<TableSnapshot>,
  current: ReadonlyArray<TableSnapshot>,
) =>
  current.flatMap((table) => {
    const before = earlier.find(
      (each) => each.logicalName === table.logicalName,
    );
    if (before === undefined) return [];
    return TableSnapshot.diff(before, table)
      .filter(isBreaking)
      .map(
        (change) =>
          `table ${table.logicalName}: ${TableSnapshot.changeLabel(change)}${editsOf(change)}`,
      );
  });

export const breaksIn = (
  seen: ReadonlyArray<string>,
  current: ReadonlyArray<TableSnapshot>,
): Effect.Effect<ReadonlyArray<string>> =>
  Effect.map(
    Effect.forEach(seen, (text) =>
      Effect.orElseSucceed(parsed(text), () => [] as Array<TableSnapshot>),
    ),
    (earlier) => [
      ...new Set(earlier.flatMap((tables) => breaksAgainst(tables, current))),
    ],
  );
