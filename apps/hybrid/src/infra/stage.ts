import { where as whereOn } from '@kestack/web-platform/app/alchemy';
import { Effect } from 'effect';

/*
 * Where Hybrid is served on the Stage being run, as the Web Platform says
 * (`hybrid.kishore.app`, `pr12-hybrid.kishore.app`, and the API Worker
 * beside it at `api-hybrid.kishore.app`, `pr12-api-hybrid.kishore.app`).
 * People sign in through the one Auth Worker of the domain the Stage is
 * on, whose cookie every origin under it shares.
 */

export const HYBRID = { host: 'hybrid', zone: 'kishore.app' } as const;

/**
 * The API Worker's URL under `alchemy dev`, aliased by `pnpm dev` without
 * the branch, so every worktree calls the same name.
 */
const API_DEV_URL = 'https://api-hybrid.kishore.computer';

/** Where the Stage being run serves things. */
export const where = Effect.gen(function* () {
  const at = yield* whereOn(HYBRID);
  return {
    ...at,
    auth: at.dev ? 'https://auth.kishore.computer' : 'https://auth.kishore.app',
    url: (api?: string) =>
      at.dev && api !== undefined ? API_DEV_URL : at.url(api),
  };
});
