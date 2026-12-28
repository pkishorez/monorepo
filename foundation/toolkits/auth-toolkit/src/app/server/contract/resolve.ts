import type { Effect } from 'effect';

import type { Principal } from '../../guard/index.js';

export interface Resolution {
  readonly principal: Principal;
  readonly refreshedCookies: ReadonlyArray<string>;
  readonly expiresAt?: number | undefined;
}

export type Resolve = (
  request: Request,
) => Effect.Effect<Resolution | null, unknown>;
