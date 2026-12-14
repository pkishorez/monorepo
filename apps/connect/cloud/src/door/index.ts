import { Effect, Option, Schema } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import {
  connectHost,
  type Door,
  type DoorRelease,
  encodedPath,
  FILE_LINK_PREFIX,
  isOfficial,
  LINK_MAX_AGE,
  LINK_PATH,
  LinkAsked,
  type LinkGiven,
  mayCall,
  readFileLink,
  RESTART_PATH,
  signFileLink,
  verifyFileLink,
  type PageAt,
  BUNDLE_ENTRY,
  BUNDLE_PATH,
  type Bundle,
  type BundleFile,
  SESSION_PATH,
  UI_PATH,
  UI_VERSION_HEADER,
} from '@kestack/connect-protocol/forward';
import { isHubOnPhone } from '@kestack/connect-protocol/frame';
import { LIVE_PATH } from '@kestack/connect-protocol/live';
import { statusOf } from '@kestack/connect-protocol/heartbeat';
import type { PluginEntry } from '@kestack/connect-protocol/hub';
import {
  officialAppOf,
  type ReleaseList,
  releaseOf,
} from '@kestack/connect-protocol/releases';
import { NO_STORE, problem, signedOut } from './answers.js';
import {
  type DoorComputer,
  forward,
  isOn,
  newestFirst,
  reachable,
  reportedTitle,
  send,
} from './forward.js';
import { tooOldToFollow } from './live.js';
import { tooOldLine } from './restart.js';
import { iconPng, iconSvg } from './icon.js';
import {
  bundleFile,
  NATIVE_FILES,
  NATIVE_PAGE,
  nativeHtml,
  servedFrom,
} from './native.js';
import { type McpStore, mcpOver as mcpWith } from './mcp/index.js';
import {
  ASSETS_PREFIX,
  ICON_PATH,
  MANIFEST_PATH,
  manifestOf,
  PNG_ICONS,
  shellHtml,
  titled,
  WORKER_PATH,
  workerScript,
} from './shell.js';

const COMPUTER = /^\/c\/([A-Za-z0-9_-]{1,128})(\/.*)?$/;

const doorOf = (rest: string): Door =>
  rest.startsWith('/files/')
    ? 'files'
    : rest.startsWith(`${UI_PATH}/`)
      ? 'ui'
      : rest === RESTART_PATH
        ? 'restart'
        : rest === LIVE_PATH
          ? 'live'
          : 'rpc';

const reads = (method: string) => method === 'GET' || method === 'HEAD';

const ownOrHub = (origin: string, url: URL) =>
  origin === url.origin || isHubOnPhone(origin);

const fromItself = (request: Request, url: URL) => {
  const origin = request.headers.get('origin');
  return origin === null ? reads(request.method) : ownOrHub(origin, url);
};

const decodeAsked = Schema.decodeUnknownOption(
  Schema.fromJsonString(LinkAsked),
);

const signInFirst = (request: Request, page: PageAt) =>
  new Response(null, {
    status: 302,
    headers: {
      location: `https://${connectHost(page)}/?back=${encodeURIComponent(request.url)}`,
      'cache-control': 'no-store',
    },
  });

const inIosApp = (request: Request) => {
  const agent = request.headers.get('user-agent') ?? '';
  return agent.includes('AppleWebKit/') && !agent.includes('Safari/');
};

const KEPT_BY_IOS = 'private, max-age=0, stale-while-revalidate=31536000';

const shell = (request: Request, page: PageAt) =>
  new Response(shellHtml(page.plugin, connectHost(page)), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': inIosApp(request) ? KEPT_BY_IOS : 'no-cache',
      'x-content-type-options': 'nosniff',
      'content-security-policy': `frame-ancestors 'self' https://${connectHost(page)}`,
      'referrer-policy': 'strict-origin-when-cross-origin',
    },
  });

const ICON_HEADERS = {
  'cache-control': 'public, max-age=86400',
  'x-content-type-options': 'nosniff',
};

const isIcon = (pathname: string): pathname is keyof typeof PNG_ICONS =>
  Object.hasOwn(PNG_ICONS, pathname);

const drawn = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

const pngOf = (plugin: string, pathname: keyof typeof PNG_ICONS) => {
  const letter = plugin.charAt(0);
  const key = `${letter}${pathname}`;
  const kept = drawn.get(key);
  if (kept !== undefined) return kept;
  const { size, shape } = PNG_ICONS[pathname];
  const made = iconPng(letter, size, shape);
  drawn.set(key, made);
  made.catch(() => drawn.delete(key));
  return made;
};

const icon = async (page: PageAt, pathname: string) => {
  if (pathname === ICON_PATH)
    return new Response(iconSvg(page.plugin), {
      headers: { ...ICON_HEADERS, 'content-type': 'image/svg+xml' },
    });
  if (!isIcon(pathname)) return null;
  return new Response((await pngOf(page.plugin, pathname)).slice(), {
    headers: { ...ICON_HEADERS, 'content-type': 'image/png' },
  });
};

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
        version: computer.versions[page.plugin] || null,
        status: statusOf(computer.statuses, page.plugin),
      }));
    });

  const computersOf = (userId: string, page: PageAt) =>
    Effect.map(shownOf(userId, page), (computers) =>
      Response.json(computers, { headers: NO_STORE }),
    );

  const servingOf = (userId: string, page: PageAt) =>
    Effect.map(listOf(userId, page.plugin), (computers) => {
      const now = options.now();
      return newestFirst(
        computers.filter((computer) => reachable(computer, now)),
        page.plugin,
      );
    });

  const newestOf = (userId: string, plugin: string) =>
    Effect.map(store.plugins(userId), (entries): DoorRelease | null => {
      const entry = entries.find(({ name }) => name === plugin);
      const release =
        entry === undefined || !isOfficial(entry.source)
          ? null
          : releaseOf(options.releases, plugin);
      if (release === null) return null;
      const { version, note, builtAt } = officialAppOf(release);
      return version === null ? null : { version, note, builtAt };
    });

  const sessionOf = (userId: string, page: PageAt) =>
    Effect.gen(function* () {
      const computers = yield* shownOf(userId, page);
      const [served] = yield* servingOf(userId, page);
      return Response.json(
        {
          account: userId,
          computers,
          ui: served?.versions[page.plugin] || null,
          release: yield* newestOf(userId, page.plugin),
        },
        { headers: NO_STORE },
      );
    });

  const manifest = (page: PageAt, principal: Principal | null) =>
    Effect.gen(function* () {
      const title =
        principal === null
          ? null
          : reportedTitle(
              yield* listOf(principal.user.id, page.plugin),
              page.plugin,
            );
      return Response.json(manifestOf(title ?? titled(page.plugin)), {
        headers: {
          'content-type': 'application/manifest+json',
          'cache-control': 'no-cache',
          vary: 'Cookie',
        },
      });
    });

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
        Effect.map((answer) =>
          rest === RESTART_PATH && answer.status === 401
            ? problem(409, 'ComputerTooOld', tooOldLine(computer))
            : rest === LIVE_PATH && answer.status === 401
              ? tooOldToFollow(computer)
              : answer,
        ),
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
      let answer = problem(
        503,
        'NoComputerOnline',
        `No Computer that runs ${page.plugin} is online.`,
      );
      for (const computer of yield* servingOf(userId, page)) {
        answer = yield* toComputer(request, userId, page, computer.id, rest);
        const version = computer.versions[page.plugin];
        if (version) answer.headers.set(UI_VERSION_HEADER, version);
        if (answer.status < 500) break;
      }
      if (
        rest.startsWith(ASSETS_PREFIX) &&
        (answer.ok || answer.status === 304) &&
        inIosApp(request)
      )
        answer.headers.set('cache-control', KEPT_BY_IOS);
      return answer;
    });

  const asked = (request: Request, from: string, method = 'GET') =>
    new Request(new URL(from, request.url), {
      method,
      headers: { 'user-agent': request.headers.get('user-agent') ?? '' },
    });

  const versionOf = (answer: Response) =>
    answer.headers.get(UI_VERSION_HEADER) || null;

  const updating = () =>
    problem(503, 'Updating', 'This app is updating. Try again.');

  const nativePage = (request: Request, userId: string, page: PageAt) =>
    Effect.gen(function* () {
      const script = yield* uiFile(
        asked(request, NATIVE_FILES[0]!.from, 'HEAD'),
        userId,
        page,
        NATIVE_FILES[0]!.from,
      );
      const version = versionOf(script);
      if (!script.ok || version === null)
        return script.ok ? updating() : script;
      return new Response(nativeHtml(page.plugin, version), {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-cache',
          'x-content-type-options': 'nosniff',
          'content-security-policy': `frame-ancestors 'self' https://${connectHost(page)}`,
          [UI_VERSION_HEADER]: version,
        },
      });
    });

  const bundleOf = (request: Request, userId: string, page: PageAt) =>
    Effect.gen(function* () {
      const answers = yield* Effect.forEach(
        NATIVE_FILES,
        ({ path, from }) =>
          Effect.map(
            uiFile(asked(request, from), userId, page, from),
            (answer) => ({ path, answer }),
          ),
        { concurrency: 'unbounded' },
      );
      const [script, styles, ...assets] = answers;
      for (const needed of [script!, styles!])
        if (!needed.answer.ok) return needed.answer;
      const version = versionOf(script!.answer);
      if (version === null) return updating();
      const kept = [
        script!,
        styles!,
        ...assets.filter(({ answer }) => answer.ok),
      ];
      if (kept.some(({ answer }) => versionOf(answer) !== version))
        return updating();
      const files: Array<BundleFile> = yield* Effect.promise(() =>
        Promise.all([
          bundleFile(
            BUNDLE_ENTRY,
            new TextEncoder().encode(nativeHtml(page.plugin, version)),
          ),
          ...kept.map(async ({ path, answer }) =>
            bundleFile(path, new Uint8Array(await answer.arrayBuffer())),
          ),
        ]),
      );
      const bundle: Bundle = {
        name: page.plugin,
        version,
        entry: BUNDLE_ENTRY,
        files,
      };
      return Response.json(bundle, { headers: NO_STORE });
    });

  const placeOf = (userId: string, page: PageAt, id: string) =>
    Effect.gen(function* () {
      const computer = (yield* store.computers(userId)).find(
        (each) => each.id === id,
      );
      if (computer === undefined) return null;
      const entry = (yield* store.plugins(userId)).find(
        ({ name }) => name === page.plugin,
      );
      return entry === undefined || !isOn(entry, id) ? null : computer;
    });

  const giveLink = (request: Request, userId: string, page: PageAt, url: URL) =>
    Effect.gen(function* () {
      const text = yield* Effect.promise(() => request.text().catch(() => ''));
      const asked = decodeAsked(text);
      if (Option.isNone(asked))
        return problem(400, 'BadLink', 'Ask for one file on one Computer.');
      const { computer: id, path } = asked.value;
      const computer = yield* placeOf(userId, page, id);
      if (computer === null)
        return problem(
          404,
          'PluginNotOn',
          `${page.plugin} is not on a Computer ${id} of yours.`,
        );
      const until = options.now() + LINK_MAX_AGE;
      const token = yield* Effect.promise(() =>
        signFileLink(options.linkKey, {
          user: userId,
          plugin: page.plugin,
          computer: id,
          path,
          until,
        }),
      );
      const given: LinkGiven = {
        url: `${url.origin}${FILE_LINK_PREFIX}${token}`,
        until,
      };
      return Response.json(given, { headers: NO_STORE });
    });

  const linkedFile = (request: Request, page: PageAt, url: URL) =>
    Effect.gen(function* () {
      const token = url.pathname.slice(FILE_LINK_PREFIX.length);
      const claimed = readFileLink(token);
      if (claimed === null || claimed.plugin !== page.plugin)
        return problem(403, 'BadLink', 'This link is not for this Plugin.');
      const link = yield* Effect.promise(() =>
        verifyFileLink(options.linkKey, token, options.now()),
      );
      if (link === null)
        return problem(
          403,
          'BadLink',
          'This link has ended or was not signed by Connect.',
        );
      const plain = new Request(`${url.origin}${url.pathname}`, {
        method: request.method,
        headers: request.headers,
      });
      return yield* toComputer(
        plain,
        link.user,
        page,
        link.computer,
        `/files/${encodedPath(link.path)}`,
      );
    });

  const answer = (
    request: Request,
    page: PageAt,
    principal: Principal | null,
  ): Effect.Effect<Response> => {
    const url = new URL(request.url);
    const { pathname } = url;
    if (pathname.startsWith(FILE_LINK_PREFIX))
      return reads(request.method)
        ? linkedFile(request, page, url)
        : Effect.succeed(
            new Response('Method not allowed', {
              status: 405,
              headers: { allow: 'GET, HEAD' },
            }),
          );
    if (pathname === LINK_PATH) {
      if (request.method !== 'POST')
        return Effect.succeed(
          new Response('Method not allowed', {
            status: 405,
            headers: { allow: 'POST' },
          }),
        );
      const origin = request.headers.get('origin');
      if (origin === null || !ownOrHub(origin, url))
        return Effect.succeed(
          problem(403, 'NotThisPlugin', 'Only this Plugin may ask for a link.'),
        );
      if (principal === null) return Effect.succeed(signedOut());
      return giveLink(request, principal.user.id, page, url);
    }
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
    if (pathname === MANIFEST_PATH) return manifest(page, principal);
    if (pathname === '/')
      return Effect.succeed(
        principal === null ? signInFirst(request, page) : shell(request, page),
      );
    const native = servedFrom(pathname);
    if (
      pathname === BUNDLE_PATH ||
      pathname === NATIVE_PAGE ||
      native !== null
    ) {
      if (principal === null) return Effect.succeed(signedOut());
      const userId = principal.user.id;
      return pathname === BUNDLE_PATH
        ? bundleOf(request, userId, page)
        : native === null
          ? nativePage(request, userId, page)
          : uiFile(request, userId, page, native);
    }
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
    const { pathname } = new URL(request.url);
    if (reads(request.method)) {
      const drawn = await icon(page, pathname);
      if (drawn !== null) return drawn;
    }
    if (pathname.startsWith(FILE_LINK_PREFIX))
      return Effect.runPromise(answer(request, page, null));
    const principal = await options.whoIs(request).catch(() => undefined);
    if (principal === undefined && pathname === MANIFEST_PATH)
      return Effect.runPromise(manifest(page, null));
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
      newestFirst,
      online: (computer) => reachable(computer, options.now()),
      title: (computers, plugin) =>
        reportedTitle(computers, plugin) ?? titled(plugin),
    },
  });

export { credentialCaller } from './mcp/index.js';
export { hubAgentsOver, isHubAgentsPath } from './agents.js';
export { hubLiveOver } from './live.js';
export { nudgeOver } from './nudge.js';
export { restartOver } from './restart.js';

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
  readonly linkKey: string;
  readonly releases: ReleaseList;
}

export type { DoorComputer } from './forward.js';
export type { McpStore, Signed } from './mcp/index.js';
