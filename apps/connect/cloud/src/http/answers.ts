import type { Principal } from '@kestack/auth-toolkit';
import { isHubOnPhone } from '@kestack/connect-plugin-contract/shared';

export type WhoIs = (request: Request) => Promise<Principal | null>;

export const NO_STORE = { 'cache-control': 'no-store', vary: 'Cookie, Origin' };

export const problem = (status: number, error: string, why: string) =>
  Response.json({ error, why }, { status, headers: NO_STORE });

export const signedOut = () =>
  problem(401, 'SignedOut', 'Sign in to Connect to reach your Computers.');

export const signInUnavailable = () =>
  problem(503, 'SignInUnavailable', 'The sign-in service did not answer.');

export const notFound = (pathname: string) =>
  problem(404, 'NotFound', `Nothing is at ${pathname}.`);

export const notAllowed = (allow: string) =>
  new Response('Method not allowed', { status: 405, headers: { allow } });

export const reads = (method: string) => method === 'GET' || method === 'HEAD';

const OTHER_SITES = new Set(['cross-site', 'same-site']);

export const isTheHub = (origin: string, request: Request) =>
  origin === new URL(request.url).origin || isHubOnPhone(origin);

export const fromHub = (request: Request) => {
  const origin = request.headers.get('origin');
  if (origin !== null) return isTheHub(origin, request);
  const site = request.headers.get('sec-fetch-site');
  return reads(request.method) && (site === null || !OTHER_SITES.has(site));
};

export const principalOf = (request: Request, whoIs: WhoIs) =>
  whoIs(request).catch(() => undefined);

const EXPECT_USER = 'expect-user';

export const accountChanged = () =>
  problem(
    409,
    'AccountChanged',
    'You switched account in another tab. Reload to go on.',
  );

export const signedInAs = async (
  request: Request,
  whoIs: WhoIs,
): Promise<Principal | Response> => {
  const principal = await principalOf(request, whoIs);
  if (principal === undefined) return signInUnavailable();
  if (principal === null) return signedOut();
  const expected = request.headers.get(EXPECT_USER);
  return expected !== null &&
    request.headers.get('authorization') === null &&
    expected !== principal.user.id
    ? accountChanged()
    : principal;
};
