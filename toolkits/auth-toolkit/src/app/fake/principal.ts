import type { SignInPrincipal } from '../guard/index.js';
import { fakeToken, fakeUser } from './token.js';

const NEVER_EXPIRES = new Date('9999-12-31T00:00:00.000Z');

const signedIn = (
  input: { readonly email: string; readonly name?: string | undefined },
  id: string,
): SignInPrincipal | null => {
  const user = fakeUser(input);
  if (user === null) return null;
  return {
    kind: 'session',
    user: { id: user.id, email: user.email, name: user.name },
    session: { id, expiresAt: NEVER_EXPIRES },
  };
};

export const fakePrincipal = (token: string): SignInPrincipal | null => {
  const named = fakeToken.read(token);
  return named === null ? null : signedIn(named, token);
};

/**
 * The fake User `email` names on a Sign-in of its own, `id`, as a device
 * signed in as them holds one, for `fakeGuard.rpc({ as })`: the same User as
 * `fakeAccounts` signs in for that email.
 *
 * Null when the email is not at `FAKE_DOMAIN`.
 */
export const fakeSignIn = (email: string, id: string): SignInPrincipal | null =>
  signedIn({ email }, id);
