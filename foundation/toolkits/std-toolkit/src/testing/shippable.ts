import { readFile } from 'node:fs/promises';
import { basename, dirname, relative, resolve } from 'node:path';
import { Effect } from 'effect';
import { expect } from 'vitest';
import {
  findUpgradeFailures,
  type UpgradeCheckOptions,
  type UpgradeRoot,
} from '../eschema/index.js';
import { loadSteps, splitVersionedName, type Migrations } from '../db/index.js';
import {
  TableSnapshot,
  type SnapshotChange,
  type TableSource,
} from '../snapshot/index.js';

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
            'Running vitest with -u does not accept a breaking change, and nothing else does: the check against the snapshot each table keeps refuses it too, at deploy or at setup. A stored version is frozen once shipped: undo the edit and add the change as a new version of the entity instead, or make a new version of the table, with a migration to it.',
          ].join('\n'),
        ]),
  ];
};

const sourceOf = (table: TableSource) => ('meta' in table ? table.meta : table);

const checkTable = async (
  table: TableSource,
  baseline: TableSnapshot | undefined,
  path: string,
  file: string,
  options: ShippableOptions,
): Promise<void> => {
  const { logicalName, entities } = sourceOf(table);
  if (entities.every(({ name }) => name.startsWith('__')))
    throw new Error(
      `Table "${logicalName}" has no entities; pass them to StdTable.make.`,
    );
  const current = TableSnapshot.capture(table);
  const isFirstOfItsVersion =
    baseline !== undefined && isOlderVersion(baseline.logicalName, logicalName);
  const changes =
    baseline === undefined || isFirstOfItsVersion
      ? []
      : TableSnapshot.diff(baseline, current);
  const upgrades = await Effect.runPromise(
    findUpgradeFailures(upgradeRoots(table), options),
  );
  const refused = refusals(file, changes, upgrades);
  if (refused.length > 0)
    throw new Error(
      [`Table "${logicalName}" is not safe to ship.`, ...refused].join('\n\n'),
    );
  const message = isFirstOfItsVersion
    ? `${file} still holds "${baseline.logicalName}", and the table is now "${logicalName}". Run vitest with -u to write the new version's snapshot.`
    : changes.length === 0
      ? undefined
      : [
          `Table "${logicalName}" no longer matches its snapshot file:`,
          '',
          TableSnapshot.renderChanges(changes),
          '',
          `These changes keep every stored row readable. Run vitest with -u to accept them into ${file}.`,
        ].join('\n');
  if (
    changes.length === 0 &&
    !isFirstOfItsVersion &&
    (await readPrior(path, file)) !== undefined
  )
    return;
  await expect(await serialize(current), message).toMatchFileSnapshot(path);
};

const isOlderVersion = (left: string, right: string) => {
  const [older, newer] = [splitVersionedName(left), splitVersionedName(right)];
  return older.name === newer.name && older.version < newer.version;
};

/**
 * The one test a persistent table needs: it fails unless it is safe to ship.
 *
 * Every stored version must upgrade, and the snapshot file must be up to date
 * with no breaking change: `vitest -u` writes it, but never accepts one.
 *
 * Given migrations it also checks that the steps join, and each older version
 * against `migrations/v<N>/` beside the file.
 */
export async function expectTableShippable(
  subject: TableSource | Migrations,
  file: string,
  options: ShippableOptions = {},
): Promise<void> {
  const { testPath } = expect.getState();
  const path =
    testPath === undefined ? resolve(file) : resolve(dirname(testPath), file);
  const baseline = await readPrior(path, file);
  if ('steps' in subject) {
    for (const { from } of await Effect.runPromise(loadSteps(subject))) {
      const { version } = splitVersionedName(from.meta.logicalName);
      const older = resolve(
        dirname(path),
        'migrations',
        `v${version}`,
        basename(path),
      );
      const olderFile = relative(dirname(path), older);
      await checkTable(
        from as unknown as TableSource,
        (await readPrior(older, olderFile)) ??
          (baseline?.logicalName === from.meta.logicalName
            ? baseline
            : undefined),
        older,
        olderFile,
        options,
      );
    }
    return checkTable(
      subject.table as unknown as TableSource,
      baseline,
      path,
      file,
      options,
    );
  }
  const { logicalName } = sourceOf(subject);
  if (splitVersionedName(logicalName).version > 1)
    throw new Error(
      `Table "${logicalName}" has older versions; pass its migrations instead of the table.`,
    );
  await checkTable(subject, baseline, path, file, options);
}
