import type { Effect } from 'effect';

import type { Principal } from '../../guard/index.js';

/** Who a request is from, and the Sign-in cookies refreshed while finding
 * out. */
export interface Resolution {
  readonly principal: Principal;
  readonly refreshedCookies: ReadonlyArray<string>;
}

/** The Resolver: finds out who a request is from; null for nobody, a
 * failure when it could not be found out. */
export type Resolve = (
  request: Request,
) => Effect.Effect<Resolution | null, unknown>;
