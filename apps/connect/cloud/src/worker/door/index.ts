import { Effect } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import {
  connectHost,
  type Door,
  mayCall,
  type PageAt,
  SESSION_PATH,
  TIDY_PATH,
  UI_PATH,
} from '@kestack/connect-protocol/forward';
import type { PluginEntry } from '@kestack/connect-protocol/hub';
import {
  type DoorComputer,
  forward,
  isOn,
  newestOf,
  reachable,
  reportedTitle,
  send,
} from './forward.js';
import { type McpStore, mcpOver as mcpWith } from './mcp/index.js';
import {
  shellHtml,
  tidyHtml,
  titled,
  WORKER_PATH,
  workerScript,
} from './shell.js';

const COMPUTER = /^\/c\/([A-Za-z0-9_-]{1,128})(\/.*)?$/;

const NO_STORE = { 'cache-control': 'no-store', vary: 'Cookie, Origin' };

const problem = (status: number, error: string, why: string) =>
  Response.json({ error, why }, { status, headers: NO_STORE });

const signedOut = () =>
  problem(401, 'SignedOut', 'Sign in to Connect to reach your Computers.');

const doorOf = (rest: string): Door =>
  rest.startsWith('/files/')
    ? 'files'
    : rest.startsWith(`${UI_PATH}/`)
      ? 'ui'
      : 'rpc';

const reads = (method: string) => method === 'GET' || method === 'HEAD';

const fromItself = (request: Request, url: URL) => {
  const origin = request.headers.get('origin');
  return origin === null ? reads(request.method) : origin === url.origin;
};

const signInFirst = (request: Request, page: PageAt) =>
  new Response(null, {
    status: 302,
    headers: {
      location: `https://${connectHost(page)}/?back=${encodeURIComponent(request.url)}`,
      'cache-control': 'no-store',
    },
  });

const shell = (page: PageAt) =>
  new Response(shellHtml(page.plugin), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
      'content-security-policy': `frame-ancestors 'self' https://${connectHost(page)}`,
      'referrer-policy': 'strict-origin-when-cross-origin',
    },
  });

const tidyPage = (page: PageAt) =>
  new Response(tidyHtml(connectHost(page)), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': `frame-ancestors https://${connectHost(page)}`,
      'referrer-policy': 'strict-origin-when-cross-origin',
    },
  });

const worker = () =>
  new Response(workerScript, {
    headers: {
      'content-type': 'text/javascript; charset=utf-8',
      'cache-control': 'no-cache',
      'service-worker-allowed': '/',
    },
  });

export const doorOver = (options: DoorOptions) => {
  const { store } = options;

  const listOf = (userId: string, plugin: string) =>
    Effect.gen(function* () {
      const entry = (yield* store.plugins(userId)).find(
        ({ name }) => name === plugin,
      );
      const computers = yield* store.computers(userId);
      return entry === undefined
        ? []
        : computers.filter(({ id }) => isOn(entry, id));
    });

  const shownOf = (userId: string, page: PageAt) =>
    Effect.map(listOf(userId, page.plugin), (computers) => {
      const now = options.now();
      return computers.map((computer) => ({
        id: computer.id,
        name: computer.displayName ?? computer.name,
        online: reachable(computer, now),
        kind: computer.kind,
      }));
    });

  const computersOf = (userId: string, page: PageAt) =>
    Effect.map(shownOf(userId, page), (computers) =>
      Response.json(computers, { headers: NO_STORE }),
    );

  const sessionOf = (userId: string, page: PageAt) =>
    Effect.map(shownOf(userId, page), (computers) =>
      Response.json({ account: userId, computers }, { headers: NO_STORE }),
    );

  const toComputer = (
    request: Request,
    userId: string,
    page: PageAt,
    id: string,
    rest: string,
  ) =>
    Effect.gen(function* () {
      if (
        !mayCall({ _tag: 'You' }, { plugin: page.plugin, door: doorOf(rest) })
      )
        return problem(403, 'NotAllowed', 'You may not call this Plugin.');
      const computer = (yield* store.computers(userId)).find(
        (each) => each.id === id,
      );
      if (computer === undefined)
        return problem(404, 'ComputerNotFound', `You have no Computer ${id}.`);
      const entry = (yield* store.plugins(userId)).find(
        ({ name }) => name === page.plugin,
      );
      if (entry === undefined || !isOn(entry, id))
        return problem(
          404,
          'PluginNotOn',
          `${page.plugin} is not on ${computer.displayName ?? computer.name}.`,
        );
      const at = options.now();
      if (computer.url === null || !reachable(computer, at))
        return problem(
          503,
          'ComputerOffline',
          `${computer.displayName ?? computer.name} is offline.`,
        );
      return yield* forward({
        fetch: options.fetch,
        request,
        computer: { ...computer, url: computer.url },
        plugin: page.plugin,
        rest,
        at,
      }).pipe(
        Effect.catch(() =>
          Effect.succeed(
            problem(
              502,
              'ComputerUnreachable',
              `${computer.displayName ?? computer.name} did not answer.`,
            ),
          ),
        ),
      );
    });

  const uiFile = (
    request: Request,
    userId: string,
    page: PageAt,
    rest: string,
  ) =>
    Effect.gen(function* () {
      const now = options.now();
      const online = (yield* listOf(userId, page.plugin)).filter((computer) =>
        reachable(computer, now),
      );
      const newest = newestOf(online, page.plugin);
      return newest === null
        ? problem(
            503,
            'NoComputerOnline',
            `No Computer that runs ${page.plugin} is online.`,
          )
        : yield* toComputer(request, userId, page, newest.id, rest);
    });

  const answer = (
    request: Request,
    page: PageAt,
    principal: Principal | null,
  ): Effect.Effect<Response> => {
    const url = new URL(request.url);
    const { pathname } = url;
    const at = COMPUTER.exec(pathname);
    if (at !== null && !fromItself(request, url))
      return Effect.succeed(
        problem(
          403,
          'NotThisPlugin',
          'Only this Plugin may call its Computers.',
        ),
      );
    if (at === null && !reads(request.method))
      return Effect.succeed(
        new Response('Method not allowed', {
          status: 405,
          headers: { allow: 'GET, HEAD' },
        }),
      );
    if (pathname === WORKER_PATH) return Effect.succeed(worker());
    if (pathname === TIDY_PATH) return Effect.succeed(tidyPage(page));
    if (pathname === '/')
      return Effect.succeed(
        principal === null ? signInFirst(request, page) : shell(page),
      );
    if (
      at === null &&
      pathname !== '/computers' &&
      pathname !== SESSION_PATH &&
      !pathname.startsWith(`${UI_PATH}/`)
    )
      return Effect.succeed(
        problem(404, 'NotFound', `Nothing is at ${pathname}.`),
      );
    if (principal === null) return Effect.succeed(signedOut());
    const userId = principal.user.id;
    if (at !== null)
      return toComputer(
        request,
        userId,
        page,
        at[1]!,
        (at[2] ?? '/').replace(/(.)\/+$/, '$1'),
      );
    if (pathname === '/computers') return computersOf(userId, page);
    if (pathname === SESSION_PATH) return sessionOf(userId, page);
    return uiFile(request, userId, page, pathname);
  };

  return async (request: Request, page: PageAt): Promise<Response> => {
    const principal = await options.whoIs(request).catch(() => undefined);
    if (principal === undefined)
      return problem(
        503,
        'SignInUnavailable',
        'The sign-in service did not answer.',
      );
    return Effect.runPromise(answer(request, page, principal));
  };
};

export const mcpOver = (options: {
  readonly store: McpStore;
  readonly fetch: typeof globalThis.fetch;
  readonly now: () => number;
}) =>
  mcpWith({
    store: options.store,
    now: options.now,
    forwarding: {
      send: (computer, plugin, sent) =>
        computer.url === null
          ? Effect.fail(new Error(`${computer.id} has no Tunnel`))
          : send({
              fetch: options.fetch,
              computer: { ...computer, url: computer.url },
              plugin,
              at: options.now(),
              sent,
            }),
      newest: newestOf,
      online: (computer) => reachable(computer, options.now()),
      title: (computers, plugin) =>
        reportedTitle(computers, plugin) ?? titled(plugin),
    },
  });

export { credentialCaller } from './mcp/index.js';

export interface DoorStore {
  readonly computers: (
    userId: string,
  ) => Effect.Effect<ReadonlyArray<DoorComputer>>;
  readonly plugins: (
    userId: string,
  ) => Effect.Effect<ReadonlyArray<PluginEntry>>;
}

export interface DoorOptions {
  readonly store: DoorStore;
  readonly whoIs: (request: Request) => Promise<Principal | null>;
  readonly fetch: typeof globalThis.fetch;
  readonly now: () => number;
}

export type { DoorComputer } from './forward.js';
export type { McpStore, Signed } from './mcp/index.js';
