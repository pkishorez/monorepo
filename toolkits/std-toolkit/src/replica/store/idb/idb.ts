import { Effect } from 'effect';
import { IDB } from '../../../db/idb/index.js';
import { makeStore } from '../../shared/store/index.js';
import { sharedByTabs } from '../shared/index.js';

/*
 * The Store in IndexedDB, shared by a browser's tabs: one database per
 * Instance, named `<name>/<replica>·<key>`, shared as `sharedByTabs` says.
 *
 * Two Stores with different names, such as one per Account, never meet:
 * their databases, channels and locks are all named under their own.
 */

export interface IdbOptions {
  /**
   * What every database of this Store is named under: `replica` unless
   * given, such as `replica-<accountId>` for one Store per Account. No other
   * Store's name may start with it and a `/`, since this Store lists and
   * prunes everything under it.
   */
  readonly name?: string;
}

const factory = (): IDBFactory => {
  const found = (globalThis as { readonly indexedDB?: IDBFactory }).indexedDB;
  if (found === undefined)
    throw new Error(
      '[@kestack/std-toolkit/replica] IndexedDB is not available here',
    );
  return found;
};

const idb = (options: IdbOptions = {}) => {
  const name = options.name ?? 'replica';
  return makeStore({
    name,
    table: (database, table) =>
      IDB.bind(table, {
        database: IDB.database({ databaseName: database }),
        // A local copy of the Backend: refetched when a change wipes it.
        mode: 'disposable',
      }).layer,
    ...sharedByTabs(name),
    databases: Effect.tryPromise(() => factory().databases()).pipe(
      Effect.map((databases) =>
        databases.flatMap(({ name }) => (name === undefined ? [] : [name])),
      ),
    ),
    // Open connections close themselves on the version change a delete
    // raises, so the request completes rather than staying blocked.
    destroy: (database) =>
      Effect.callback<void, unknown>((resume) => {
        const request = factory().deleteDatabase(database);
        request.onsuccess = () => resume(Effect.void);
        request.onerror = () => resume(Effect.fail(request.error));
      }),
  });
};

/** The Store in IndexedDB, shared by this browser's tabs: `IdbStore.make({ name })`. */
export const IdbStore = { make: idb };
