import { SQLite } from '../../../db/sqlite/index.js';
import type { SQLitePool } from '../../../db/sqlite/drivers/opfs/index.js';
import { makeStore } from '../../shared/store/index.js';
import { sharedByTabs } from '../shared/index.js';

/*
 * The Store in a pool of SQLite files, shared by a browser's tabs: one
 * file per Instance, named `<name>/<replica>·<key>`, shared as
 * `sharedByTabs` says. A pool in OPFS keeps them where a browser keeps a
 * frame's files even when it drops the frame's IndexedDB, as iOS does on
 * every launch.
 *
 * A table is set up the first time it is used, as IndexedDB prepares a
 * store the first time it opens, so opening an Instance stays at once.
 */

export interface SqliteOptions {
  readonly pool: SQLitePool;
  /**
   * What every file of this Store is named under: `replica` unless given.
   * No other Store's name may start with it and a `/`, since this Store
   * lists and prunes everything under it.
   */
  readonly name?: string;
}

const sqlite = (options: SqliteOptions) => {
  const name = options.name ?? 'replica';
  const { pool } = options;
  return makeStore({
    name,
    table: (database, table) =>
      SQLite.bind(table, {
        database: pool.driver(database),
        // A local copy of the Backend: refetched when a change wipes it.
        mode: 'disposable',
        setup: 'onFirstUse',
      }).layer,
    ...sharedByTabs(name),
    databases: pool.files,
    destroy: pool.remove,
  });
};

/** The Store in a pool of SQLite files, shared by this browser's tabs: `SqliteStore.make({ pool, name })`. */
export const SqliteStore = { make: sqlite };
