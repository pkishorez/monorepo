import { where as whereOn } from '@kestack/web-platform/app/alchemy';
import { Effect } from 'effect';

/*
 * Where Just in Case is served on the Stage being run, as the Web Platform
 * says (`jic.kishore.app`, `pr12-jic.kishore.app`), its Vault Worker beside
 * it (`vault-jic.kishore.app`), and the Auth Worker it signs in with.
 * Sign-in works only where the site, the Vault Worker and the Auth Worker
 * share a cookie domain: `.kishore.computer` under `alchemy dev`,
 * `.kishore.app` on a deployed Stage.
 */

export const JIC = { host: 'jic', zone: 'kishore.app' } as const;

/** The Vault Worker's URL under `alchemy dev`, aliased by `pnpm dev:real`. */
const VAULT_DEV_URL = 'https://vault-jic.kishore.computer';

/** Where the Stage being run serves things, and the Auth Worker it signs in with. */
export const where = Effect.gen(function* () {
  const at = yield* whereOn(JIC);
  return {
    ...at,
    url: (api?: string) =>
      at.dev && api !== undefined ? VAULT_DEV_URL : at.url(api),
    auth: at.dev ? 'https://auth.kishore.computer' : 'https://auth.kishore.app',
  };
});
