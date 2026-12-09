import * as Cloudflare from '@alchemy.run/cloudflare';
import { Stage } from 'alchemy';
import { Effect } from 'effect';
import { backend } from '@kestack/web-platform/app/alchemy';
import { where } from './stage.ts';

/*
 * The API Worker, a plain Worker whose `main` is its entry under
 * `src/apis/api`, with a D1 database of its own for what the sync
 * endpoint received and the self-test reports, and the Auth Worker's URL,
 * which `/whoami` asks who a cookie belongs to. Its tables are made by the
 * Worker itself on first use, so there is nothing to migrate. Under
 * `alchemy dev` it listens on a fixed port, which the `dev` script names
 * to Portless as `api-hybrid.kishore.computer`.
 */

export const ApiDatabase = Cloudflare.D1.Database(
  'ApiDatabase',
  Effect.gen(function* () {
    const stage = yield* Stage;
    return { name: `hybrid-api-${stage}` };
  }),
);

export const ApiWorker = Cloudflare.Worker(
  'Api',
  Effect.gen(function* () {
    const at = yield* where;
    const domain = at.domain('api');
    return {
      main: './src/apis/api/worker.server.ts',
      ...backend(at),
      compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
      ...(domain === undefined ? {} : { domain }),
      ...(at.dev ? { dev: { port: 4591, strictPort: true } } : {}),
      env: { DB: ApiDatabase, AUTH_URL: at.auth },
    };
  }),
);
