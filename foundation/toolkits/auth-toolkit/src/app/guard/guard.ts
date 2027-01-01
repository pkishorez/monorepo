import { Context, type Effect } from 'effect';

import type { Forbidden } from './errors.js';
import type { Permission } from './permission.js';
import type { Principal } from './principal.js';

/** Who made this call: the person, and the app they used. */
export class User
  extends /*#__PURE__*/ Context.Service<User, Principal>()(
    '@kestack/auth-toolkit/User',
  ) {}

/** Which kind of caller a call is open to, once someone is signed in. */
export type Label =
  | { readonly kind: 'ownApps' }
  | { readonly kind: 'thirdParty'; readonly permission: Permission };

export type Check = (principal: Principal) => Effect.Effect<void, Forbidden>;

export const Policies = /*#__PURE__*/ Context.Reference<ReadonlyArray<Check>>(
  '@kestack/auth-toolkit/Policies',
  { defaultValue: () => [] },
);
