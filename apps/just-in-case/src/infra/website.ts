import { Site } from '@kestack/web-platform/app/alchemy';
import * as Output from 'alchemy/Output';
import { Effect } from 'effect';
import { JIC, where } from './stage.ts';
import { VaultWorker } from './vault.ts';

/*
 * The site, as the Web Platform deploys a Kabuki Start app. Where the Auth
 * Worker and the Vault Worker are is a `VITE_*` env entry, which Vite
 * inlines into the browser's code, under `alchemy dev` and in a deploy
 * alike.
 */

export const Website = Site({ ...JIC, id: 'JustInCase' }, () =>
  Effect.gen(function* () {
    const at = yield* where;
    const vault = yield* VaultWorker;
    return {
      env: {
        VITE_AUTH_URL: at.auth,
        VITE_VAULT_URL:
          at.url('vault') ??
          Output.map(vault.url, (url) => {
            if (url === undefined)
              throw new Error('The Vault Worker has no URL');
            return url;
          }),
      },
    };
  }),
);
