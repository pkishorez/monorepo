import { Effect } from 'effect';
import { verify } from '@kestack/auth-toolkit/server';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { AuthorVault, CALLER_HEADER } from './author-vault.ts';
import {
  LinkNotFound,
  OPEN_PATH,
  OpenApi,
  VAULT_PATH,
} from './rpc/contract/index.ts';

/*
 * The Vault Worker: each author's letters live in a Durable Object of
 * their own, named by their User id. The vault socket is opened only from
 * the site, by a signed-in author: the Worker checks the session cookie
 * with the Auth Worker and hands the Durable Object who it is in a header
 * the browser can never set. A letter's link names the Durable Object it
 * lives in, so anyone holding it may ask that one object to open it.
 */

export { AuthorVault };

/** What this Worker is handed by Alchemy. */
interface Env {
  readonly AUTH_URL: string;
  readonly SITE_ORIGIN: string;
  readonly VAULT: DurableObjectNamespace<AuthorVault>;
}

const text = (body: string, status: number, headers: HeadersInit = {}) =>
  new Response(body, { status, headers });

/** The CORS headers for `request`: its origin is echoed only when it is the site's. */
const corsFor = (request: Request, site: string): Record<string, string> =>
  request.headers.get('origin') === site
    ? {
        'access-control-allow-origin': site,
        'access-control-allow-methods': 'POST',
        'access-control-allow-headers':
          request.headers.get('access-control-request-headers') ?? '',
        'access-control-max-age': '600',
        vary: 'Origin',
      }
    : { vary: 'Origin' };

const withHeaders = (response: Response, extra: Record<string, string>) => {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(extra)) headers.set(name, value);
  return new Response(response.body, { status: response.status, headers });
};

/** The vault socket, opened by the signed-in author from the site alone. */
const openVault = async (request: Request, env: Env) => {
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
    return text('Expected a WebSocket', 426);
  if (request.headers.get('origin') !== env.SITE_ORIGIN)
    return text('Not from the site', 403);
  const principal = await verify(request, { url: env.AUTH_URL });
  if (principal === null) return text('Sign in first', 401);
  const { id, email, name } = principal.user;
  const forwarded = new Request(request);
  forwarded.headers.set(CALLER_HEADER, JSON.stringify({ id, email, name }));
  return env.VAULT.getByName(id).fetch(forwarded);
};

/** A letter's link, `<object>.<token>`: the Durable Object it lives in. */
const objectOf = (env: Env, link: string) => {
  const object = link.split('.')[0] ?? '';
  try {
    return env.VAULT.get(env.VAULT.idFromString(object));
  } catch {
    return null;
  }
};

/** Answers a link that names no Durable Object: no such letter, as the object itself would say. */
const nowhere = server(
  OpenApi,
  OpenApi.toLayer({
    Open: ({ link }) => Effect.fail(new LinkNotFound({ link })),
  }),
);

const openLetter = async (request: Request, env: Env, link: string) => {
  const cors = corsFor(request, env.SITE_ORIGIN);
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: cors });
  const object = objectOf(env, link);
  if (object === null) return withHeaders(await nowhere(request), cors);
  const forwarded = new Request(request);
  forwarded.headers.delete(CALLER_HEADER);
  return withHeaders(await object.fetch(forwarded), cors);
};

export default {
  fetch: (request: Request, env: Env): Promise<Response> | Response => {
    const { pathname } = new URL(request.url);
    if (pathname === VAULT_PATH) return openVault(request, env);
    if (pathname.startsWith(`${OPEN_PATH}/`))
      return openLetter(
        request,
        env,
        decodeURIComponent(pathname.slice(OPEN_PATH.length + 1)),
      );
    return text('Not found', 404);
  },
};
