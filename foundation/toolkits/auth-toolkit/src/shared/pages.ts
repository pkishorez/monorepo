export const RETURN_TO = 'return_to';
export const ADD_ACCOUNT = 'add_account';

const isRewrittenByBrowsers = (value: string) =>
  [...value].some((char) => {
    const code = char.charCodeAt(0);
    return code < 0x20 || code === 0x7f || char === '\\';
  });

const PLACEHOLDER_ORIGIN = 'https://auth.invalid';

const isUnder = (hostname: string, domain: string) =>
  hostname === domain || hostname.endsWith(`.${domain}`);

export const sameOriginPath = (value: string | null | undefined) => {
  if (!value?.startsWith('/') || value.startsWith('//')) return undefined;
  if (isRewrittenByBrowsers(value)) return undefined;
  const url = new URL(value, PLACEHOLDER_ORIGIN);
  return url.origin === PLACEHOLDER_ORIGIN
    ? url.pathname + url.search + url.hash
    : undefined;
};

export interface ReturnTrust {
  readonly cookieDomain: string;
  readonly origin: string;
}

const trustedUrl = (value: string, trust: ReturnTrust) => {
  if (isRewrittenByBrowsers(value) || value.trim() !== value) return undefined;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  const protocols = new Set(['https:', new URL(trust.origin).protocol]);
  return protocols.has(url.protocol) &&
    !url.username &&
    !url.password &&
    isUnder(url.hostname, trust.cookieDomain.replace(/^\./, '').toLowerCase())
    ? url.href
    : undefined;
};

export const returnDestination = (
  returnTo: string | null | undefined,
  trust?: ReturnTrust,
) =>
  sameOriginPath(returnTo) ??
  (returnTo && trust ? trustedUrl(returnTo, trust) : undefined) ??
  '/';

const withQuery = (path: string, query: Record<string, string | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, value);
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
};

export const loginHref = (
  returnTo?: string,
  adding = false,
  trust?: ReturnTrust,
) => {
  const back = returnDestination(returnTo, trust);
  return withQuery('/login', {
    [ADD_ACCOUNT]: adding ? '1' : undefined,
    [RETURN_TO]: back !== '/' ? back : undefined,
  });
};

export const deviceHref = (userCode: string, account?: string) =>
  withQuery('/device', { code: userCode, account });

export const signedOAuthQuery = (search: string) => {
  const params = new URLSearchParams(search);
  if (!params.has('sig')) return undefined;
  const names = new Set(params.getAll('ba_param'));
  if (names.size === 0) return undefined;
  const signed = new URLSearchParams();
  for (const [key, value] of params) {
    if (key === 'sig' || key === 'ba_param' || names.has(key)) {
      signed.append(key, value);
    }
  }
  return signed.toString();
};

export const OAUTH_QUERY = 'oauth';

export const oauthQueryOf = (search: string) => {
  const params = new URLSearchParams(search);
  return signedOAuthQuery(params.get(OAUTH_QUERY) ?? search);
};

export function oauthInOneParam(search: string): string | null {
  const params = new URLSearchParams(search);
  if (!params.has('sig') || !params.has('ba_param')) return null;
  const names = params.getAll('ba_param');
  const signed = new URLSearchParams();
  const rest = new URLSearchParams();
  params.forEach((value, key) => {
    if (key === 'sig' || key === 'ba_param' || names.includes(key))
      signed.append(key, value);
    else rest.append(key, value);
  });
  rest.set('oauth', signed.toString());
  return `?${rest.toString()}`;
}
