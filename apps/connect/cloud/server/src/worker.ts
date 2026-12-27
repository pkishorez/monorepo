import { auth } from '@kestack/auth-toolkit/server';
import { publicBucket } from '@kestack/connect-releases';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeD1SQLite } from '@kestack/std-toolkit/db/sqlite/d1';
import { cloudHandler } from './api/index.ts';
import { connectTable } from './db/index.ts';
import { servicesLayer } from './services/index.ts';

interface Env {
  readonly AUTH_URL: string;
  readonly DB: D1Database;
  readonly PRODUCTION_URL?: string;
  readonly RELEASES: R2Bucket;
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const services = servicesLayer({
      table: SQLite.bind(connectTable, {
        database: makeD1SQLite({ database: env.DB }),
        mode: 'persistent',
      }).layer,
      bucket: env.RELEASES,
      production:
        env.PRODUCTION_URL === undefined
          ? null
          : publicBucket(env.PRODUCTION_URL),
      site: new URL(request.url).origin,
    });
    return cloudHandler(auth.rpc({ url: env.AUTH_URL }), services)(request);
  },
};
