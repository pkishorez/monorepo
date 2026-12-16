import { makeSignature } from 'better-auth/crypto';
import type { AuthWorker } from './service.js';

export interface TestCookie {
  readonly name: string;
  readonly value: string;
  readonly domain: string;
  readonly path: string;
  readonly httpOnly: boolean;
  readonly secure: boolean;
  readonly sameSite: 'Lax' | 'Strict' | 'None';
}

export interface TestSignIn {
  readonly userId: string;
  /** What a browser holds after this sign-in: the Session cookie and the Account's own, as Playwright's `addCookies` takes them. */
  readonly cookies: ReadonlyArray<TestCookie>;
  /** The same cookies as one `cookie` header. */
  readonly header: string;
}

const isThisMachine = (hostname: string) =>
  hostname === 'localhost' ||
  hostname === '127.0.0.1' ||
  hostname === '[::1]' ||
  hostname.endsWith('.localhost');

const sameSiteOf = (value: unknown): TestCookie['sameSite'] => {
  const said = typeof value === 'string' ? value.toLowerCase() : 'lax';
  return said === 'strict' ? 'Strict' : said === 'none' ? 'None' : 'Lax';
};

/**
 * Signs a User in on an Auth Worker running on this machine, as Google would, and returns the cookies their browser would then hold.
 *
 * For tests on a developer's machine only: it refuses an Auth Worker whose
 * `url` is not `localhost`, and nothing deployed may import it. The User is
 * made on first use; each call is a new Session.
 */
export const signInForTests = async (
  worker: AuthWorker,
  user: { readonly email: string; readonly name: string },
): Promise<TestSignIn> => {
  const context = await worker.auth.$context;
  const { hostname } = new URL(context.baseURL);
  if (!isThisMachine(hostname))
    throw new Error(
      `signInForTests: ${hostname} is not this machine; test sign-in runs only against an Auth Worker on localhost.`,
    );
  const found = await context.internalAdapter.findUserByEmail(user.email);
  const made =
    found?.user ??
    (await context.internalAdapter.createUser(
      { ...user, emailVerified: true },
      { method: 'test' },
    ));
  const session = await context.internalAdapter.createSession(made.id);
  const value = encodeURIComponent(
    `${session.token}.${await makeSignature(session.token, context.secret)}`,
  );
  const { name, attributes } = context.authCookies.sessionToken;
  const cookieOf = (cookieName: string): TestCookie => ({
    name: cookieName,
    value,
    domain:
      attributes.domain === undefined
        ? hostname
        : `.${attributes.domain.replace(/^\./, '')}`,
    path: attributes.path ?? '/',
    httpOnly: attributes.httpOnly ?? true,
    secure: attributes.secure ?? false,
    sameSite: sameSiteOf(attributes.sameSite),
  });
  const cookies = [
    cookieOf(name),
    cookieOf(`${name}_multi-${session.token.toLowerCase()}`),
  ];
  return {
    userId: made.id,
    cookies,
    header: cookies
      .map((cookie) => `${cookie.name}=${cookie.value}`)
      .join('; '),
  };
};
