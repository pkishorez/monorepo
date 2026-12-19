import { Context, Effect, Redacted, type Stream } from 'effect';
import type { Account } from './accounts.js';

/** The Active Account's Sign-in on this Device, token included. */
export interface DeviceSignInState {
  /** Names this Sign-in without giving its token away: signing in again, even as the same User, makes another. */
  readonly id: string;
  readonly user: Pick<Account, 'id' | 'email' | 'name'>;
  readonly token: Redacted.Redacted;
}

/**
 * The Sign-in this Device keeps, for a program that runs on after another
 * signs in, or that starts one of its own which signs its own calls.
 *
 * It asks no one: a Sign-in that ended is gone here once `Accounts.check` or a
 * refused call finds out.
 */
export class DeviceSignIn
  extends /*#__PURE__*/ Context.Service<
    DeviceSignIn,
    {
      /** The Sign-in now; null when nobody is signed in. */
      readonly current: Effect.Effect<DeviceSignInState | null>;
      /** The Sign-in now and each one after it, whichever program on this Device changed it. */
      readonly changes: Stream.Stream<DeviceSignInState | null>;
    }
  >()('@kestack/auth-toolkit/DeviceSignIn') {}

const idOf = (token: string) =>
  Effect.map(
    Effect.promise(() =>
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)),
    ),
    (hash) =>
      [...new Uint8Array(hash).slice(0, 8)]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join(''),
  );

export const deviceSignInOf = (
  { id, email, name }: DeviceSignInState['user'],
  token: string,
): Effect.Effect<DeviceSignInState> =>
  Effect.map(idOf(token), (signInId) => ({
    id: signInId,
    user: { id, email, name },
    token: Redacted.make(token),
  }));

export const sameSignIn = (
  one: DeviceSignInState | null,
  other: DeviceSignInState | null,
) => one?.id === other?.id;
