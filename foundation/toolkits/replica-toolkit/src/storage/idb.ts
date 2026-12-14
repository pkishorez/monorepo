import { Layer } from 'effect';
import { ReplicaStorage } from '../contract/index.js';
import { idbDriver } from './drivers/idb/index.js';
import { scan } from './drivers/memory/index.js';
import { makeStorage, scopeOf } from './tables/index.js';
import { tabsFor } from './tabs/index.js';

const layer = (options: IdbOptions): Layer.Layer<ReplicaStorage> =>
  Layer.effect(
    ReplicaStorage,
    makeStorage(
      idbDriver(options.prefix, scopeOf(options.prefix), scan),
      tabsFor(options.multiTab ?? true),
    ),
  );

/**
 * Storage in IndexedDB, one database per table, with a native index for
 * each of the table's indexes: `ReplicaIdb.layer({ prefix: 'connect-fake' })`.
 */
export const ReplicaIdb = { layer } as const;

/**
 * Options of the IndexedDB Layer.
 *
 * `prefix` names everything this storage keeps; two prefixes never see each
 * other. `multiTab` (on unless `false`) shares locks and changes with this
 * browser's other tabs through Web Locks and a BroadcastChannel.
 */
export interface IdbOptions {
  readonly prefix: string;
  readonly multiTab?: boolean;
}
