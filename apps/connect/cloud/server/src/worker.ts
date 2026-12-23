import { Layer } from 'effect';
import { auth } from '@kestack/auth-toolkit/server';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeD1SQLite } from '@kestack/std-toolkit/db/sqlite/d1';
import { connectTable } from './db/index.ts';
import { cloudHandler } from './handler.ts';
import { catalogLayer } from './services/catalog/index.ts';
import { readReleaseList, releasesLayer } from './services/releases/index.ts';

interface Env {
  readonly APPS: R2Bucket;
  readonly AUTH_URL: string;
  readonly DB: D1Database;
  readonly RELEASES: string;
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const table = SQLite.bind(connectTable, {
      database: makeD1SQLite({ database: env.DB }),
      mode: 'persistent',
    }).layer;
    const site = new URL(request.url).origin;
    const releases = releasesLayer(readReleaseList(env.RELEASES), site);
    const catalog = catalogLayer(env.APPS, site);
    return cloudHandler(
      auth.rpc({ url: env.AUTH_URL }),
      Layer.mergeAll(table, releases, catalog),
    )(request);
  },
};
