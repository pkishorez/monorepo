import { Guard } from '@kestack/auth-toolkit/server';
import { publicBucket } from '@kestack/connect-releases';
import { SQLite } from '@kestack/std-toolkit/sqlite';
import { D1SQLite } from '@kestack/std-toolkit/sqlite/d1';
import { cloudHandler } from './api/index.ts';
import { connectTable } from './db/index.ts';
import { servicesLayer } from './services/index.ts';

interface Env {
  readonly AUTH_URL: string;
  readonly DB: D1Database;
  readonly TABLE: string;
  readonly PRODUCTION_URL?: string;
  readonly RELEASES: R2Bucket;
}

let handlerCache: {
  readonly site: string;
  readonly env: Env;
  readonly answer: (request: Request) => Promise<Response>;
} | null = null;

const handlerFor = (site: string, env: Env) => {
  if (
    handlerCache !== null &&
    handlerCache.site === site &&
    handlerCache.env.DB === env.DB &&
    handlerCache.env.RELEASES === env.RELEASES &&
    handlerCache.env.AUTH_URL === env.AUTH_URL &&
    handlerCache.env.PRODUCTION_URL === env.PRODUCTION_URL
  )
    return handlerCache.answer;
  const services = servicesLayer({
    table: SQLite.layer(connectTable, {
      database: D1SQLite.database({ database: env.DB }),
      tableName: env.TABLE,
    }),
    bucket: env.RELEASES,
    production:
      env.PRODUCTION_URL === undefined
        ? null
        : publicBucket(env.PRODUCTION_URL),
    site,
  });
  const answer = cloudHandler({
    site,
    services,
    guardFor: (callers, address) =>
      Guard.make({
        name: 'Connect',
        authWorker: env.AUTH_URL,
        address,
        callers,
      }),
  });
  handlerCache = { site, env, answer };
  return answer;
};

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handlerFor(new URL(request.url).origin, env)(request);
  },
};
