import type { Context, Layer } from 'effect';
import {
  each,
  under as underCatalog,
  type Catalog,
  type Each,
  type ShapedByItsList,
  type UnderOptions,
} from '../../../shared/tree/index.js';
import type { SQLiteDriver } from '../../shared/database/index.js';
import { opfsPool, type SQLitePool } from './pool.js';

/*
 * SQLite files in OPFS, one per database, kept as the database tree
 * (`db/tree`) lists them: the same names, groups, `keep` and `tidy` as
 * `IDB.under`, over a pool's files instead of IndexedDB's databases.
 */

export interface OpfsUnderOptions extends UnderOptions {
  readonly pool: SQLitePool;
}

const catalogOf = (pool: SQLitePool): Catalog<SQLiteDriver> => ({
  kind: 'SQLite',
  connect: pool.driver,
  names: pool.files,
  remove: pool.remove,
});

/**
 * The Layer of a Service whose static `list` is an app's databases, every
 * one a SQLite file of `pool` named under `root`:
 * `OpfsSQLite.under(Databases, 'connect-plugin', { pool })`.
 */
const under = <S extends Context.Key<any, any> & { readonly list: Each }>(
  service: S & ShapedByItsList<S, SQLiteDriver>,
  root: string,
  options: OpfsUnderOptions,
): Layer.Layer<Context.Service.Identifier<S>> =>
  underCatalog(catalogOf(options.pool), service, root, options);

export const OpfsSQLite = {
  pool: opfsPool,
  databases: each,
  each,
  under,
} as const;
