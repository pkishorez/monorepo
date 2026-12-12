import { platform, type Platform } from './platform.ts';

/** The variant of a plugin's support for a platform where it cannot work. */
export interface Unavailable<Reason extends string> {
  readonly _tag: 'Unavailable';
  readonly reason: Reason;
  readonly platform: Platform;
}

/** The plugin cannot work on `on` (where the page runs, unless given), for `reason`. */
export const unavailable = <const Reason extends string>(
  reason: Reason,
  on: Platform = platform(),
): Unavailable<Reason> => ({ _tag: 'Unavailable', reason, platform: on });
