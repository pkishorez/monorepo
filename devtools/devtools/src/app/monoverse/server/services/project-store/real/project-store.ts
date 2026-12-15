import { mkdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { basename, dirname, join } from 'node:path';
import { Effect, Layer } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { SQLite, type SQLiteDriver } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import type { ProjectEntry } from '../../../rpc/projects/contract/index.js';
import {
  ProjectStore,
  ProjectStoreError,
  type ProjectStoreShape,
} from '../contract/index.js';
import {
  projectTable,
  tableName,
  type ProjectEntryEntitySchema,
} from './stored-entries.js';

type StoredEntry = Entity<typeof ProjectEntryEntitySchema.Type>;

const nameOf = (path: string): string => {
  try {
    const { name } = JSON.parse(
      readFileSync(join(path, 'package.json'), 'utf8'),
    ) as { name?: unknown };
    if (typeof name === 'string' && name.trim() !== '') return name;
  } catch {}
  return basename(path);
};

const entryOf = ({
  id,
  path,
  addedAt,
}: StoredEntry['value']): ProjectEntry => ({
  id,
  path,
  name: nameOf(path),
  addedAt,
});

const onePerPath = (newestFirst: ReadonlyArray<StoredEntry['value']>) =>
  newestFirst.filter(
    ({ path }, index) =>
      newestFirst.findIndex((row) => row.path === path) === index,
  );

const storeError = (operation: string, cause: unknown) =>
  new ProjectStoreError({ operation, cause: String(cause) });

export const makeSqliteProjectStore = (options: {
  readonly path: string;
  readonly driver?: SQLiteDriver | undefined;
}) =>
  Effect.gen(function* () {
    const database =
      options.driver ??
      (yield* Effect.acquireRelease(
        Effect.try({
          try: () => {
            if (options.path !== ':memory:')
              mkdirSync(dirname(options.path), { recursive: true });
            return makeNodeSQLite({ path: options.path });
          },
          catch: (cause) => storeError('open', cause),
        }),
        (driver) => Effect.sync(() => driver.close?.()),
      ));
    const bound = SQLite.bind(projectTable, {
      database,
      tableName,
      mode: 'persistent',
    });
    const provideSqlite = <A, E>(
      effect: Effect.Effect<A, E, Layer.Success<typeof bound.layer>>,
    ) => Effect.provide(effect, bound.layer);

    yield* bound.setup.pipe(
      Effect.mapError((cause) => storeError('setup', cause)),
    );

    const readRows = () =>
      Effect.gen(function* () {
        const rows: Array<StoredEntry['value']> = [];
        let after: StoredEntry | undefined;
        for (;;) {
          const page = yield* projectTable.entities.entries.query(
            'primary',
            { pk: {}, '>': null },
            after === undefined ? undefined : { after },
          );
          rows.push(...page.items.map((item) => item.value));
          const last = page.items.at(-1);
          if (!page.hasMore || last === undefined) break;
          after = last;
        }
        return rows.sort((a, b) => b.addedAt - a.addedAt);
      });

    const listAll = () =>
      readRows().pipe(Effect.map((rows) => onePerPath(rows).map(entryOf)));

    const shape: ProjectStoreShape = {
      list: () =>
        provideSqlite(listAll()).pipe(
          Effect.mapError((cause) => storeError('list', cause)),
        ),
      add: (path, was) =>
        provideSqlite(
          Effect.gen(function* () {
            const known = (yield* listAll()).find(
              (entry) => entry.path === path,
            );
            if (known !== undefined) return known;
            const item = yield* projectTable.entities.entries.insert({
              id: was?.id ?? randomUUID(),
              path,
              addedAt: was?.addedAt ?? Date.now(),
            });
            return entryOf(item.value);
          }),
        ).pipe(Effect.mapError((cause) => storeError('add', cause))),
      remove: (id) =>
        provideSqlite(
          Effect.gen(function* () {
            const existing = yield* projectTable.entities.entries.get({ id });
            if (existing === null) return false;
            const rows = yield* readRows();
            yield* Effect.forEach(
              rows.filter(({ path }) => path === existing.value.path),
              (row) =>
                projectTable.entities.entries.danger.hardDelete(
                  { id: row.id },
                  'I KNOW WHAT I AM DOING',
                ),
            );
            return true;
          }),
        ).pipe(Effect.mapError((cause) => storeError('remove', cause))),
    };
    return shape;
  });

export const sqliteProjectStoreLayer = (options: { readonly path: string }) =>
  Layer.effect(ProjectStore, makeSqliteProjectStore(options));
