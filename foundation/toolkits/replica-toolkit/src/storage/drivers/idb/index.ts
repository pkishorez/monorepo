import { Effect } from 'effect';
import type {
  RowFilter,
  StorageDriver,
  StoredRow,
} from '../../../contract/index.js';
import { connection, indexName, META, ROWS } from './connection.js';
import { committed, factory, failed, keyOf, request } from './requests.js';

const stored = (record: unknown): StoredRow => {
  const { id, value } = record as StoredRow;
  return { id, value };
};

const unique = (rows: ReadonlyArray<StoredRow>) => [
  ...new Map(rows.map((row) => [row.id, row])).values(),
];

type Scan = (
  rows: Iterable<StoredRow>,
  filter: RowFilter,
) => ReadonlyArray<StoredRow>;

export const idbDriver = (
  prefix: string,
  scope: string,
  scan: Scan,
): StorageDriver => {
  const nameOf = (path: string) => `${scope}/${path}`;

  return {
    engine: 'idb',
    prefix,
    open: (spec) =>
      Effect.gen(function* () {
        const idb = yield* factory;
        const opening = yield* connection(idb, spec, nameOf(spec.path));
        yield* opening;

        const known = new Set(spec.indexes.map(indexName));

        const all = (db: IDBDatabase) =>
          request(`read ${spec.path}`, () =>
            db.transaction(ROWS).objectStore(ROWS).getAll(),
          ).pipe(Effect.map((records) => records.map(stored)));

        const byIndex = (db: IDBDatabase, filter: RowFilter) => {
          const keys = filter.values.map(keyOf);
          if (
            !known.has(indexName(filter.index)) ||
            keys.some((key) => key === undefined)
          )
            return Effect.map(all(db), (rows) => scan(rows, filter));
          return Effect.gen(function* () {
            const index = db
              .transaction(ROWS)
              .objectStore(ROWS)
              .index(indexName(filter.index));
            const found = yield* Effect.forEach(keys, (key) =>
              request(`read ${spec.path}`, () => index.getAll(key!)),
            );
            return unique(found.flat().map(stored));
          });
        };

        return {
          read: (filter) =>
            Effect.flatMap(opening, (db) =>
              filter === undefined ? all(db) : byIndex(db, filter),
            ),
          get: (id) =>
            Effect.flatMap(opening, (db) =>
              request(`get ${id} of ${spec.path}`, () =>
                db.transaction(ROWS).objectStore(ROWS).get(id),
              ),
            ).pipe(
              Effect.map((record) =>
                record === undefined ? undefined : stored(record),
              ),
            ),
          meta: (key) =>
            Effect.flatMap(opening, (db) =>
              request(`read ${key} of ${spec.path}`, () =>
                db.transaction(META).objectStore(META).get(key),
              ),
            ),
          write: (change) =>
            Effect.flatMap(opening, (db) =>
              committed(
                `write ${spec.path}`,
                () => db.transaction([ROWS, META], 'readwrite'),
                (transaction) => {
                  const rows = transaction.objectStore(ROWS);
                  const meta = transaction.objectStore(META);
                  for (const row of change.put)
                    rows.put({ id: row.id, value: row.value });
                  for (const id of change.remove) rows.delete(id);
                  for (const [key, value] of Object.entries(change.meta))
                    if (value === undefined) meta.delete(key);
                    else meta.put(value, key);
                },
              ),
            ),
        };
      }),
    list: Effect.gen(function* () {
      const idb = yield* factory;
      const databases = yield* Effect.tryPromise({
        try: () => idb.databases(),
        catch: failed('list its databases'),
      });
      const start = `${scope}/`;
      return databases.flatMap(({ name }) =>
        name !== undefined && name.startsWith(start)
          ? [name.slice(start.length)]
          : [],
      );
    }),
    drop: (path) =>
      Effect.flatMap(factory, (idb) =>
        Effect.asVoid(
          request(`delete ${path}`, () => idb.deleteDatabase(nameOf(path))),
        ),
      ),
  };
};
