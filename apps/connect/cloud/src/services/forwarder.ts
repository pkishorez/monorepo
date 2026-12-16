import { Duration, Effect, Layer } from 'effect';
import {
  FetchHttpClient,
  HttpClient,
  HttpClientError,
  HttpClientRequest,
} from 'effect/http';
import { RpcClient, type RpcClientError, RpcSerialization } from 'effect/rpc';
import {
  belowMinimum,
  type ComputerKind,
  type ReportedPlugin,
  type Statuses,
  statusOf,
} from '@kestack/connect-plugin-contract/shared';
import { isOnline } from '@kestack/connect-cloud-contract/heartbeat';
import {
  FORWARD_HEADER,
  forwardPath,
  RESTART_PATH,
  signForward,
} from '@kestack/connect-cloud-contract/forward';
import type { PluginEntry } from '@kestack/connect-cloud-contract/hub';
import {
  EVERY_PLUGIN,
  REPORT_PATH,
} from '@kestack/connect-cloud-contract/live';
import {
  UPDATE_PATH,
  UpdateApi,
  type Updated,
} from '@kestack/connect-cloud-contract/update';
import { isPluginRequired, isRequired, type Newest } from './standing.js';

export interface TunnelComputer {
  readonly id: string;
  readonly name: string;
  readonly displayName: string | null;
  readonly url: string | null;
  readonly key: string;
  readonly lastSeen: number;
  readonly kind: ComputerKind | null;
  readonly reported: Readonly<Record<string, ReportedPlugin>>;
  readonly statuses: Statuses;
  readonly versions: Readonly<Record<string, string>>;
  readonly contracts: Readonly<Record<string, number>> | null;
}

export type Tunnelled = TunnelComputer & { readonly url: string };

export interface Sent {
  readonly method: string;
  readonly rest: string;
  readonly headers: Headers;
  readonly body: BodyInit | null;
}

const PASSED = [
  'accept',
  'content-type',
  'range',
  'if-range',
  'if-none-match',
  'if-modified-since',
  'last-event-id',
];

const KEPT_BACK = [
  'set-cookie',
  'set-cookie2',
  'clear-site-data',
  'service-worker-allowed',
  'link',
  'refresh',
  'content-security-policy',
  'content-disposition',
];

const INERT = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'video/ogg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
]);

const NOTHING_RUNS = "sandbox; default-src 'none'";

const mediaOf = (headers: Headers) =>
  (headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();

const inertHeaders = (from: Headers) => {
  const headers = new Headers(from);
  for (const name of KEPT_BACK) headers.delete(name);
  headers.set('content-security-policy', NOTHING_RUNS);
  headers.set('x-content-type-options', 'nosniff');
  if (!INERT.has(mediaOf(headers)))
    headers.set('content-disposition', 'attachment');
  return headers;
};

const NUDGE_WITHIN = Duration.seconds(2);

export const nameOf = (computer: TunnelComputer) =>
  computer.displayName ?? computer.name;

export const isOn = (entry: PluginEntry, computer: string) =>
  !entry.off.includes(computer);

export const reachable = (computer: TunnelComputer, now: number) =>
  computer.url !== null && isOnline(computer, now);

const versionOf = (computer: TunnelComputer, plugin: string) =>
  computer.versions[plugin] ?? '0.0.0';

const isReady = (computer: TunnelComputer, plugin: string) =>
  statusOf(computer.statuses, plugin)?._tag === 'Ready';

const okOnly = Layer.effect(
  HttpClient.HttpClient,
  Effect.map(HttpClient.HttpClient, HttpClient.filterStatusOk),
).pipe(Layer.provide(FetchHttpClient.layer));

const answeredStatus = (error: RpcClientError.RpcClientError) => {
  const { reason } = error;
  return reason._tag === 'HttpError' &&
    reason.cause instanceof HttpClientError.StatusCodeError
    ? reason.cause.response.status
    : null;
};

export const newestFirst = <C extends TunnelComputer>(
  computers: ReadonlyArray<C>,
  plugin: string,
): ReadonlyArray<C> =>
  [...computers].sort((a, b) => {
    const ready = Number(isReady(b, plugin)) - Number(isReady(a, plugin));
    if (ready !== 0) return ready;
    const [older, newer] = [versionOf(a, plugin), versionOf(b, plugin)];
    return belowMinimum(older, newer) ? 1 : belowMinimum(newer, older) ? -1 : 0;
  });

const reportedOf = (computer: TunnelComputer, plugin: string) =>
  Object.hasOwn(computer.reported, plugin)
    ? computer.reported[plugin]!
    : undefined;

const isTitled = (computer: TunnelComputer, plugin: string) => {
  const title = reportedOf(computer, plugin)?.title ?? '';
  return title !== '' && title !== plugin;
};

export const reportedTitle = (
  computers: ReadonlyArray<TunnelComputer>,
  plugin: string,
): string | null => {
  const [newest] = newestFirst(
    computers.filter((computer) => isTitled(computer, plugin)),
    plugin,
  );
  return newest === undefined ? null : reportedOf(newest, plugin)!.title;
};

export const titled = (name: string) =>
  name
    .split('-')
    .filter((word) => word !== '')
    .map((word) => `${word[0]!.toUpperCase()}${word.slice(1)}`)
    .join(' ');

export const tooOldToReload = (computer: TunnelComputer) =>
  `Update Connect on ${nameOf(computer)} to reload from here.`;

export const tooOldToUpdate = (computer: TunnelComputer) =>
  `Connect on ${nameOf(computer)} is too old to update from here: run \`npm i -g @kestack/connect@latest\` on it, then start it again.`;

export const UPDATE_REQUIRED = 426;

const isUpdate = (plugin: string, rest: string) =>
  plugin === EVERY_PLUGIN && rest === UPDATE_PATH;

export const refusalOf = (
  computer: TunnelComputer,
  plugin: string,
  rest: string,
  newest: Newest,
): string | null => {
  if (isUpdate(plugin, rest)) return null;
  if (isRequired(computer, newest))
    return `${nameOf(computer)} needs an update first: tap Update on it in Computers.`;
  if (plugin !== EVERY_PLUGIN && isPluginRequired(computer, plugin, newest))
    return `${titled(plugin)} on ${nameOf(computer)} needs an update first: tap Update on it in Computers.`;
  return null;
};

const refused = (why: string) =>
  Response.json(
    { error: 'UpdateRequired', why },
    { status: UPDATE_REQUIRED, headers: { 'cache-control': 'no-store' } },
  );

export const forwarderOver = (options: {
  readonly fetch: typeof globalThis.fetch;
  readonly now: () => number;
  readonly newest: Newest;
}) => {
  const signed = (
    computer: Tunnelled,
    plugin: string,
    rest: string,
    at: number,
  ) =>
    Effect.promise(() =>
      signForward(
        computer.key,
        {
          method: 'POST',
          plugin,
          computer: computer.id,
          path: forwardPath(plugin, rest),
        },
        at,
      ),
    );

  const send = (
    computer: Tunnelled,
    plugin: string,
    sent: Sent,
    at: number = options.now(),
  ) =>
    Effect.gen(function* () {
      const refusal = refusalOf(computer, plugin, sent.rest, options.newest);
      if (refusal !== null) return refused(refusal);
      const path = forwardPath(plugin, sent.rest);
      const method = sent.method.toUpperCase();
      const signature = yield* Effect.promise(() =>
        signForward(
          computer.key,
          { method, plugin, computer: computer.id, path },
          at,
        ),
      );
      const headers = new Headers(sent.headers);
      headers.set(FORWARD_HEADER, signature);
      const hasBody = method !== 'GET' && method !== 'HEAD';
      const init: RequestInit & { duplex?: 'half' } = {
        method,
        headers,
        redirect: 'manual',
        ...(hasBody ? { body: sent.body, duplex: 'half' } : {}),
      };
      const answer = yield* Effect.tryPromise(() =>
        options.fetch(`${computer.url.replace(/\/+$/, '')}${path}`, init),
      );
      return new Response(answer.body, {
        status: answer.status,
        statusText: answer.statusText,
        headers: inertHeaders(answer.headers),
      });
    });

  const forward = (
    request: Request,
    computer: Tunnelled,
    plugin: string,
    rest: string,
  ) => {
    const headers = new Headers();
    for (const name of PASSED) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    return send(computer, plugin, {
      method: request.method,
      rest: `${rest}${new URL(request.url).search}`,
      headers,
      body: request.body,
    });
  };

  const restart = (
    computer: TunnelComputer,
    plugin: string,
  ): Effect.Effect<void, string> => {
    const { url } = computer;
    if (url === null || !reachable(computer, options.now()))
      return Effect.fail(`${nameOf(computer)} is offline.`);
    return send({ ...computer, url }, plugin, {
      method: 'POST',
      rest: RESTART_PATH,
      headers: new Headers(),
      body: null,
    }).pipe(
      Effect.mapError(() => `${nameOf(computer)} did not answer.`),
      Effect.flatMap(({ ok, status }) =>
        ok
          ? Effect.void
          : Effect.fail(
              status === 401
                ? tooOldToReload(computer)
                : `${nameOf(computer)} could not reload it (${status}).`,
            ),
      ),
    );
  };

  const update = (
    computer: TunnelComputer,
    restart: boolean,
  ): Effect.Effect<Updated, string> => {
    const { url } = computer;
    if (url === null || !reachable(computer, options.now()))
      return Effect.fail(`${nameOf(computer)} is offline.`);
    const at = { ...computer, url };
    return Effect.gen(function* () {
      const signature = yield* signed(
        at,
        EVERY_PLUGIN,
        UPDATE_PATH,
        options.now(),
      );
      const calls = yield* RpcClient.make(UpdateApi).pipe(
        Effect.provide(
          RpcClient.layerProtocolHttp({
            url: `${url.replace(/\/+$/, '')}${forwardPath(EVERY_PLUGIN, UPDATE_PATH)}`,
            transformClient: HttpClient.mapRequest(
              HttpClientRequest.setHeader(FORWARD_HEADER, signature),
            ),
          }).pipe(Layer.provide([okOnly, RpcSerialization.layerNdjson])),
        ),
      );
      return yield* calls.Update({ restart });
    }).pipe(
      Effect.scoped,
      Effect.provideService(FetchHttpClient.Fetch, options.fetch),
      Effect.mapError((error) =>
        error._tag === 'UpdateFailed'
          ? error.why
          : answeredStatus(error) === 401
            ? tooOldToUpdate(computer)
            : `${nameOf(computer)} did not answer.`,
      ),
    );
  };

  const nudge = (
    computers: ReadonlyArray<TunnelComputer>,
  ): Effect.Effect<void> =>
    Effect.suspend(() => {
      const at = options.now();
      return Effect.forEach(
        computers.filter((computer) => reachable(computer, at)),
        (computer) =>
          send(
            { ...computer, url: computer.url! },
            EVERY_PLUGIN,
            {
              method: 'POST',
              rest: REPORT_PATH,
              headers: new Headers(),
              body: null,
            },
            at,
          ).pipe(Effect.timeout(NUDGE_WITHIN), Effect.ignore),
        { concurrency: 'unbounded', discard: true },
      );
    });

  const online = <C extends TunnelComputer>(
    computer: C,
  ): computer is C & { readonly url: string } =>
    reachable(computer, options.now());

  return {
    send,
    forward,
    restart,
    update,
    nudge,
    online,
    now: options.now,
  };
};

export type Forwarder = ReturnType<typeof forwarderOver>;
