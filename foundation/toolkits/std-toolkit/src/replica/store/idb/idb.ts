import { Effect } from 'effect';
import { IDB } from '../../../db/idb/index.js';
import { makeStore } from '../../shared/store/index.js';
import { sharedByTabs } from '../shared/index.js';

export interface IdbOptions {
  /**
   * What every database of this Store is named under: `replica` unless given,
   * such as `replica-<accountId>` for one Store per Account.
   *
   * No other Store's name may start with it and a `/`, since this Store lists
   * and prunes everything under it.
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
    table: (database, table, signal) =>
      IDB.bind(table, {
        database: IDB.database({ databaseName: database }),
        mode: 'disposable',
        signal,
      }).layer,
    ...sharedByTabs(name),
    databases: Effect.tryPromise(() => factory().databases()).pipe(
      Effect.map((databases) =>
        databases.flatMap(({ name }) => (name === undefined ? [] : [name])),
      ),
    ),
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
