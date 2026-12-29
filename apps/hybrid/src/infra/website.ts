import { Site } from '@kestack/web-platform/app/alchemy';
import { Effect } from 'effect';
import { HYBRID, where } from './stage.ts';

export const Website = Site(HYBRID, () =>
  Effect.gen(function* () {
    const { auth } = yield* where;
    return {
      main: './src/api/worker.server.ts',
      assets: { notFoundHandling: '404-page', runWorkerFirst: ['/api/*'] },
      env: { VITE_AUTH_URL: auth, AUTH_URL: auth },
    };
  }),
);
