import type { SignInPrincipal } from '../guard/index.js';
import { fakeToken, fakeUser } from './token.js';

const NEVER_EXPIRES = new Date('9999-12-31T00:00:00.000Z');

const signedIn = (
  input: { readonly email: string; readonly name?: string | undefined },
  id: string,
  app: string | null,
): SignInPrincipal | null => {
  const user = fakeUser(input);
  if (user === null) return null;
  return {
    kind: 'session',
    user: { id: user.id, email: user.email, name: user.name },
    session: { id, expiresAt: NEVER_EXPIRES },
    app,
  };
};

export const fakePrincipal = (token: string): SignInPrincipal | null => {
  const named = fakeToken.read(token);
  return named === null ? null : signedIn(named, token, null);
};

/**
 * The fake User `email` names on a Sign-in of its own, `id`, for `fakeGuard`'s
 * `as`.
 *
 * It is the same User as `fakeAccounts` signs in for that email. `app` is the
 * app that signed in; null outside kestack.test.
 */
export const fakeSignIn = (
  email: string,
  id: string,
  app: string | null = null,
): SignInPrincipal | null => signedIn({ email }, id, app);
