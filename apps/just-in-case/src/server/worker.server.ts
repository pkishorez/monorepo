import { Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient, type RpcClientError } from 'effect/rpc';
import type { Principal } from '@kestack/auth-toolkit';
import { authAs, verify } from '@kestack/auth-toolkit/server';
import { client, server } from '@kestack/rpc-toolkit/rpc/http';
import { AuthorVault, CALLER_HEADER, READER_HEADER } from './author-vault.ts';
import type { Answering, Connection, Inviter } from './db/index.ts';
import { DIRECTORY, Directory } from './directory.ts';
import {
  HandleNotFound,
  LinkNotFound,
  OPEN_PATH,
  OpenApi,
  PEOPLE_PATH,
  PeopleApi,
  PROFILE_PATH,
  SHARED_PATH,
  SharedApi,
  type Spot,
  VAULT_PATH,
} from './rpc/contract/index.ts';
import { peopleHandlers, type People } from './rpc/people/real/index.ts';

/*
 * The Vault Worker: each author's letters live in a Durable Object of
 * their own, named by their User id. The vault socket is opened only from
 * the site, by a signed-in author: the Worker checks the session cookie
 * with the Auth Worker and hands the Durable Object who it is in a header
 * the browser can never set, with the handle the Directory knows them by.
 * A letter's link names the Durable Object it lives in, so anyone holding
 * it may ask that one object to open it. A public page is found by its
 * handle: the Directory names the author, whose object lists its letters.
 * Letters shared by email are read by the signed-in person alone, by the
 * email their session was verified with: the Directory names everyone
 * whose invite they accepted, and each one's object answers with the
 * letters that list that email, a sealed one without its words. Where
 * someone is goes the same way: the Directory names everyone whose invite
 * they accepted and who shares their location with them now, and only those
 * objects are asked for their one current location. An author's own
 * location is sent to their object over their socket.
 */

export { AuthorVault, Directory };

/** What this Worker is handed by Alchemy. */
export interface Env {
  readonly AUTH_URL: string;
  readonly SITE_ORIGIN: string;
  readonly VAULT: DurableObjectNamespace<AuthorVault>;
  readonly DIRECTORY: DurableObjectNamespace<Directory>;
}

const directoryOf = (env: Env) => env.DIRECTORY.getByName(DIRECTORY);

const text = (body: string, status: number, headers: HeadersInit = {}) =>
  new Response(body, { status, headers });

/** Who sent `request`, by its session cookie, or null for nobody. */
export type Verifier = (
  request: Request,
  env: Env,
) => Promise<Principal | null>;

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

/** The CORS headers for a call that carries the session cookie. */
const signedCorsFor = (request: Request, site: string) => {
  const cors = corsFor(request, site);
  return 'access-control-allow-origin' in cors
    ? { ...cors, 'access-control-allow-credentials': 'true' }
    : cors;
};

const withHeaders = (response: Response, extra: Record<string, string>) => {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(extra)) headers.set(name, value);
  return new Response(response.body, { status: response.status, headers });
};

/** The vault socket, opened by the signed-in author from the site alone. */
const openVault = async (request: Request, env: Env, verifier: Verifier) => {
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
    return text('Expected a WebSocket', 426);
  if (request.headers.get('origin') !== env.SITE_ORIGIN)
    return text('Not from the site', 403);
  const principal = await verifier(request, env);
  if (principal === null) return text('Sign in first', 401);
  const { id, email, name } = principal.user;
  const handle = await directoryOf(env).claim({ account: id, email });
  const forwarded = new Request(request);
  forwarded.headers.set(
    CALLER_HEADER,
    JSON.stringify({ id, email, name, handle }),
  );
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

/** Answers for no Durable Object: no such letter or page, as an object itself would say. */
const nowhere = server(
  OpenApi,
  OpenApi.toLayer({
    Open: ({ link }) => Effect.fail(new LinkNotFound({ link })),
    Profile: ({ handle }) => Effect.fail(new HandleNotFound({ handle })),
  }),
);

/** Asks `object`, or no object when it is null, on behalf of anyone, from any page of the site. */
const askOpenly = async (
  request: Request,
  env: Env,
  object: { fetch: (request: Request) => Promise<Response> } | null,
) => {
  const cors = corsFor(request, env.SITE_ORIGIN);
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: cors });
  if (object === null) return withHeaders(await nowhere(request), cors);
  const forwarded = new Request(request);
  forwarded.headers.delete(CALLER_HEADER);
  forwarded.headers.delete(READER_HEADER);
  return withHeaders(await object.fetch(forwarded), cors);
};

/** The one path segment after `path`, as the RPC client may end the URL with a slash. */
const segmentAfter = (pathname: string, path: string) =>
  decodeURIComponent(pathname.slice(path.length + 1).split('/')[0] ?? '');

const openProfile = async (request: Request, env: Env, handle: string) => {
  const account =
    request.method === 'OPTIONS' ? null : await directoryOf(env).find(handle);
  return askOpenly(
    request,
    env,
    account === null ? null : env.VAULT.getByName(account),
  );
};

/** Asks `account`'s Durable Object, for the reader `email`, as the Worker alone may. */
const askShared = <A>(
  env: Env,
  account: string,
  email: string,
  ask: (
    rpc: RpcClient.FromGroup<typeof SharedApi, RpcClientError.RpcClientError>,
  ) => Effect.Effect<A, unknown>,
) => {
  const object = env.VAULT.getByName(account);
  const reach = (input: RequestInfo | URL, init?: RequestInit) =>
    object.fetch(new Request(input, init));
  return Effect.flatMap(RpcClient.make(SharedApi), ask).pipe(
    Effect.scoped,
    Effect.provide(
      client(SharedApi, {
        url: `https://vault${SHARED_PATH}`,
        headers: { [READER_HEADER]: email },
      }),
    ),
    Effect.provideService(FetchHttpClient.Fetch, reach as typeof fetch),
    Effect.orDie,
  );
};

const peopleOf = (env: Env): People => {
  const directory = directoryOf(env);
  return {
    invite: (inviter: Inviter, emails: ReadonlyArray<string>) =>
      Effect.promise(() => directory.invite(inviter, emails)),
    connectionsOf: (email: string) =>
      Effect.promise(
        () =>
          directory.connectionsOf(email) as Promise<ReadonlyArray<Connection>>,
      ),
    share: (inviter: Inviter, email: string, location: boolean) =>
      Effect.promise(() => directory.share(inviter, email, location)),
    sharingOf: (account: string) =>
      Effect.promise(
        () =>
          directory.sharingOf(account) as Promise<ReadonlyArray<Connection>>,
      ),
    answer: (answering: Answering) =>
      Effect.promise(() => directory.answer(answering)),
    sharedFrom: (account, email) =>
      askShared(env, account, email, (rpc) => rpc.Shared({ account })),
    whereaboutsOf: (account, email) =>
      askShared(
        env,
        account,
        email,
        (rpc): Effect.Effect<Spot | null, unknown> =>
          rpc.Whereabouts({ account }),
      ),
  };
};

/** The signed-in person's invites, the letters and locations shared with them, and whom they share their own with, from the site alone. */
const openPeople = async (request: Request, env: Env, verifier: Verifier) => {
  const cors = signedCorsFor(request, env.SITE_ORIGIN);
  if (request.headers.get('origin') !== env.SITE_ORIGIN)
    return text('Not from the site', 403, cors);
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: cors });
  const principal = await verifier(request, env);
  if (principal === null) return text('Sign in first', 401, cors);
  const answer = server(
    PeopleApi,
    Layer.mergeAll(
      peopleHandlers(peopleOf(env)),
      authAs(Effect.succeed(principal)),
    ),
  );
  return withHeaders(await answer(request), cors);
};

/** The Vault Worker, knowing who sent a request by `verifier`. */
export const vaultWorker = (verifier: Verifier) => ({
  fetch: (request: Request, env: Env): Promise<Response> | Response => {
    const { pathname } = new URL(request.url);
    if (pathname === VAULT_PATH) return openVault(request, env, verifier);
    if (pathname === PEOPLE_PATH || pathname.startsWith(`${PEOPLE_PATH}/`))
      return openPeople(request, env, verifier);
    if (pathname.startsWith(`${OPEN_PATH}/`))
      return askOpenly(
        request,
        env,
        objectOf(env, segmentAfter(pathname, OPEN_PATH)),
      );
    if (pathname.startsWith(`${PROFILE_PATH}/`))
      return openProfile(request, env, segmentAfter(pathname, PROFILE_PATH));
    return text('Not found', 404);
  },
});

export default vaultWorker((request, env) =>
  verify(request, { url: env.AUTH_URL }),
);
