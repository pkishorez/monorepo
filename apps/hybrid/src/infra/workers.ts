import * as Cloudflare from '@alchemy.run/cloudflare';
import { Stage } from 'alchemy';
import { Effect } from 'effect';
import { backend } from '@kestack/web-platform/app/alchemy';
import { where } from './stage.ts';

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
      main: './src/api/worker.server.ts',
      ...backend(at),
      compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
      ...(domain === undefined ? {} : { domain }),
      ...(at.dev ? { dev: { port: 4591, strictPort: true } } : {}),
      env: { DB: ApiDatabase, AUTH_URL: at.auth, SITE_URL: at.url() ?? '' },
    };
  }),
);
