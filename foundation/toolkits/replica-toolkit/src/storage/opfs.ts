import { Layer } from 'effect';
import type { SQLitePool } from '@kestack/std-toolkit/db/sqlite/opfs';
import { ReplicaStorage } from '../contract/index.js';
import { opfsDriver } from './drivers/opfs/index.js';
import { makeStorage, scopeOf } from './tables/index.js';
import { tabsFor } from './tabs/index.js';

const layer = (options: OpfsOptions): Layer.Layer<ReplicaStorage> =>
  Layer.effect(
    ReplicaStorage,
    makeStorage(
      opfsDriver(options.prefix, scopeOf(options.prefix), options.pool),
      tabsFor(options.multiTab ?? true),
    ),
  );

/**
 * Storage in one OPFS SQLite file per prefix, in a pool from
 * `@kestack/std-toolkit/db/sqlite/opfs`, with an index for each of a table's
 * indexes: `ReplicaOpfs.layer({ prefix: 'connect', pool })`.
 */
export const ReplicaOpfs = { layer } as const;

/**
 * Options of the OPFS Layer.
 *
 * `prefix` names the file this storage keeps; two prefixes never see each
 * other. `pool` is `OpfsSQLite.pool({ name, worker })`, which one Layer or
 * many may share. `multiTab` (on unless `false`) shares locks and changes
 * with this browser's other tabs through Web Locks and a BroadcastChannel.
 */
export interface OpfsOptions {
  readonly prefix: string;
  readonly pool: SQLitePool;
  readonly multiTab?: boolean;
}
