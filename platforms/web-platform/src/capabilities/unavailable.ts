import { platform, type Platform } from './platform.ts';

/*
 * Each capability answers `support` with its own tagged union: what this
 * platform can do with it, a variant per case, and the methods that work
 * only in some cases carried on those variants. A case where the
 * capability cannot work at all is `Unavailable`, the same shape in every
 * capability: why (a reason of the capability's own) and where.
 */

/** The variant of a capability's support for a platform where it cannot work. */
export interface Unavailable<Reason extends string> {
  readonly _tag: 'Unavailable';
  readonly reason: Reason;
  readonly platform: Platform;
}

/** The capability cannot work on `on` (where the page runs, unless given), for `reason`. */
export const unavailable = <const Reason extends string>(
  reason: Reason,
  on: Platform = platform(),
): Unavailable<Reason> => ({ _tag: 'Unavailable', reason, platform: on });
