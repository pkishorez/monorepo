import { vi } from 'vitest';
import { baseURL, get, post, fromPages, type Worker } from './fixture.js';

export const API = 'https://api.example.com';
export const REDIRECT = 'https://notes.example.org/callback';
export const CLIENT = 'https://notes.example.org/client.json';

type Permissions = Readonly<Record<string, string>>;

const pages = new Map<string, () => Response>();

export const onlineWorld = () => {
  pages.clear();
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input).href;
    const page = pages.get(url);
    if (!page) throw new TypeError(`Nothing answers at ${url}`);
    return page();
  });
  putClient();
};

export const putApi = (
  address: string,
  name: string,
  permissions: Permissions,
) => {
  const { origin, pathname } = new URL(address);
  const page = `${origin}/.well-known/oauth-protected-resource${pathname.replace(/\/$/, '')}`;
  pages.set(page, () =>
    Response.json({
      resource: address,
      resource_name: name,
      kestack_permissions: Object.entries(permissions).map(([each, words]) => ({
        name: each,
        words,
      })),
    }),
  );
  return {
    down: () => pages.set(page, () => new Response('down', { status: 503 })),
    gone: () => pages.set(page, () => new Response('gone', { status: 404 })),
  };
};

export const putClient = (id = CLIENT, name = 'Notes') =>
  pages.set(id, () =>
    Response.json({
      client_id: id,
      client_name: name,
      client_uri: new URL(id).origin,
      redirect_uris: [REDIRECT],
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    }),
  );

const verifier = 'v'.repeat(64);

const challenge = async () =>
  Buffer.from(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)),
  ).toString('base64url');

export interface Asking {
  readonly api?: string | ReadonlyArray<string>;
  readonly scope?: string;
  readonly client?: string;
  readonly prompt?: string;
}

export const askToConnect = async (
  worker: Worker,
  cookie: string,
  {
    api = API,
    scope = 'openid notes:read offline_access',
    client = CLIENT,
    prompt,
  }: Asking = {},
) => {
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: client,
    redirect_uri: REDIRECT,
    scope,
    state: 'state-1',
    code_challenge: await challenge(),
    code_challenge_method: 'S256',
    ...(prompt ? { prompt } : {}),
  });
  for (const each of [api].flat()) query.append('resource', each);
  const answer = await get(worker, `/oauth2/authorize?${query}`, { cookie });
  const location = answer.headers.get('location');
  if (!location) throw new Error(await answer.text());
  return new URL(location, baseURL);
};

const tokensFrom = async (worker: Worker, body: Record<string, string>) =>
  (await (
    await worker.handler(
      new Request(`${baseURL}/api/auth/oauth2/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(body),
      }),
    )
  ).json()) as {
    access_token?: string;
    refresh_token?: string;
    scope?: string;
    expires_in?: number;
    error?: string;
  };

export const redeem = (
  worker: Worker,
  code: string,
  { api = API, client = CLIENT }: { api?: string; client?: string } = {},
) =>
  tokensFrom(worker, {
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT,
    client_id: client,
    code_verifier: verifier,
    resource: api,
  });

export const renew = (
  worker: Worker,
  refreshToken: string,
  { api = API, client = CLIENT }: { api?: string; client?: string } = {},
) =>
  tokensFrom(worker, {
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: client,
    resource: api,
  });

export const answerConsent = (
  worker: Worker,
  cookie: string,
  userId: string,
  consent: URL,
  body: Record<string, unknown> = {},
) =>
  post(
    worker,
    '/consent/answer',
    { query: consent.search.slice(1), userId, accept: true, ...body },
    fromPages(cookie),
  );

export const connect = async (
  worker: Worker,
  cookie: string,
  userId: string,
  {
    allow = {},
    ...asking
  }: Asking & { allow?: Record<string, unknown>; api?: string } = {},
) => {
  const consent = await askToConnect(worker, cookie, asking);
  const answered = await answerConsent(worker, cookie, userId, consent, allow);
  const { url } = (await answered.json()) as { url: string };
  return redeem(worker, new URL(url).searchParams.get('code')!, asking);
};
