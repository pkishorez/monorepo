import { Site } from '@kestack/web-platform/app/alchemy';
import * as Output from 'alchemy/Output';
import { Effect } from 'effect';
import { HYBRID, where } from './stage.ts';
import { ApiWorker } from './workers.ts';

export const Website = Site({ ...HYBRID, assets: 'static' }, () =>
  Effect.gen(function* () {
    const at = yield* where;
    const api = yield* ApiWorker;
    return {
      env: {
        VITE_AUTH_URL: at.auth,
        VITE_API_URL:
          at.url('api') ??
          Output.map(api.url, (url) => {
            if (url === undefined) throw new Error('The API Worker has no URL');
            return url;
          }),
      },
    };
  }),
);
