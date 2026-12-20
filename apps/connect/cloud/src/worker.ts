import { Layer } from 'effect';
import { auth } from '@kestack/auth-toolkit/server';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeD1SQLite } from '@kestack/std-toolkit/db/sqlite/d1';
import { connectTable } from './db/index.ts';
import { cloudHandler } from './rpc/index.ts';
import { readReleaseList, releasesLayer } from './services/releases/index.ts';

interface Env {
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
    const releases = releasesLayer(
      readReleaseList(env.RELEASES),
      new URL(request.url).origin,
    );
    return cloudHandler(
      auth.rpc({ url: env.AUTH_URL }),
      Layer.merge(table, releases),
    )(request);
  },
};
