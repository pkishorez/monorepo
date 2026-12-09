import { Site } from '@kestack/web-platform/app/alchemy';
import * as Output from 'alchemy/Output';
import { Effect } from 'effect';
import { HYBRID, where } from './stage.ts';
import { ApiWorker } from './workers.ts';

/*
 * The site, as the Web Platform deploys a Kabuki Start app. Where the API
 * Worker and the Auth Worker are are the `VITE_API_URL` and
 * `VITE_AUTH_URL` env entries, which Vite inlines into the browser's code,
 * under `alchemy dev` and in a deploy alike.
 */

export const Website = Site(HYBRID, () =>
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
