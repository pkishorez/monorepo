import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { Effect } from 'effect';
import { expect } from 'vitest';
import {
  findUpgradeFailures,
  type UpgradeCheckOptions,
  type UpgradeRoot,
} from '../eschema/index.js';
import { TableSnapshot } from './snapshot.js';
import type { SnapshotChange } from './shared/document/index.js';
import type { TableSource } from './capture/index.js';

export type ShippableOptions = UpgradeCheckOptions;

const readPrior = async (
  path: string,
  file: string,
): Promise<TableSnapshot | undefined> => {
  let source: string;
  try {
    source = await readFile(path, 'utf8');
  } catch (cause) {
    if ((cause as { code?: string }).code === 'ENOENT') return undefined;
    throw cause;
  }
  try {
    return await Effect.runPromise(TableSnapshot.parse(JSON.parse(source)));
  } catch (cause) {
    throw new Error(
      `${file} cannot be read as a table snapshot, so breaking changes cannot be checked against it. Running vitest with -u does not replace it. Restore it from version control; only a person who has checked that nothing deployed depends on it may delete it to start a new baseline.`,
      { cause },
    );
  }
};

const serialize = (snapshot: TableSnapshot): Promise<string> =>
  Effect.runPromise(
    TableSnapshot.serialize(snapshot).pipe(
      Effect.map((encoded) => `${JSON.stringify(encoded, null, 2)}\n`),
    ),
  );

const upgradeRoots = (table: TableSource): readonly UpgradeRoot[] => {
  const source = 'meta' in table ? table.meta : table;
  return source.entities.map((entity) =>
    entity.kind === 'keyed'
      ? { schema: entity.schema, unchanged: [...entity.primary.pk] }
      : { schema: entity.schema },
  );
};

const isBreaking = ({ impact }: SnapshotChange) =>
  impact === 'breaking' || impact === 'unverifiable';

const refusals = (
  file: string,
  changes: readonly SnapshotChange[],
  upgrades: readonly string[],
): readonly string[] => {
  const blocked = changes.filter(isBreaking);
  return [
    ...(upgrades.length === 0
      ? []
      : [
          [
            'Stored versions that do not upgrade:',
            '',
            ...upgrades,
            '',
            'Fix the migration or the schema. Running vitest with -u does not change this.',
          ].join('\n'),
        ]),
    ...(blocked.length === 0
      ? []
      : [
          [
            `Breaking changes against ${file}:`,
            '',
            TableSnapshot.renderChanges(blocked),
            '',
            'Running vitest with -u does not accept a breaking change, and nothing else does: the check against the snapshot each table keeps refuses it too, at deploy or at setup. A stored version is frozen once shipped: undo the edit and add the change as a new version instead, or move the data to a new physical table name.',
          ].join('\n'),
        ]),
  ];
};

/**
 * The one test a persistent table needs: it fails unless the table is safe to
 * ship.
 *
 * Every stored version must upgrade to the latest, a keyed row must keep its
 * id and partition key, and the committed snapshot file must be up to date
 * with no breaking change. `vitest -u` writes that file, but never accepts a
 * breaking change or a failing upgrade.
 */
export async function expectTableShippable(
  table: TableSource,
  file: string,
  options: ShippableOptions = {},
): Promise<void> {
  const source = 'meta' in table ? table.meta : table;
  if (source.entities.every(({ name }) => name.startsWith('__'))) {
    throw new Error(
      `Table "${source.logicalName}" has no entities; pass them to StdTable.make.`,
    );
  }
  const state = expect.getState();
  const path =
    state.testPath === undefined
      ? resolve(file)
      : resolve(dirname(state.testPath), file);
  const prior = await readPrior(path, file);
  const current = TableSnapshot.capture(table);
  const changes = prior === undefined ? [] : TableSnapshot.diff(prior, current);
  const upgrades = await Effect.runPromise(
    findUpgradeFailures(upgradeRoots(table), options),
  );
  const refused = refusals(file, changes, upgrades);
  if (refused.length > 0) {
    throw new Error(
      [`Table "${source.logicalName}" is not safe to ship.`, ...refused].join(
        '\n\n',
      ),
    );
  }
  if (prior !== undefined && changes.length === 0) return;
  const message =
    changes.length === 0
      ? undefined
      : [
          `Table "${source.logicalName}" no longer matches its snapshot file:`,
          '',
          TableSnapshot.renderChanges(changes),
          '',
          `These changes keep every stored row readable. Run vitest with -u to accept them into ${file}.`,
        ].join('\n');
  await expect(await serialize(current), message).toMatchFileSnapshot(path);
}
