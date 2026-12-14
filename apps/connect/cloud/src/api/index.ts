import { Layer, Schema } from 'effect';
import type { auth } from '@kestack/auth-toolkit/server';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import {
  AUTH_PATH,
  AuthInfo,
  HEARTBEAT_PATH,
  HeartbeatApi,
  outdatedLine,
  UPGRADE_REQUIRED,
  VERSION_HEADER,
} from '@kestack/connect-protocol/heartbeat';
import { HUB_PATH, HubApi } from '@kestack/connect-protocol/hub';
import { allowsOrigin, pageOfHost } from '@kestack/connect-protocol/forward';
import { isHubOnPhone } from '@kestack/connect-protocol/frame';
import type { ReleaseList } from '@kestack/connect-protocol/releases';
import { heartbeatHandlers } from './heartbeat.js';
import { hubHandlers } from './hub.js';
import type { ApiStore, Nudge, Restart } from './store.js';

const isPageOrigin = (origin: string) => {
  try {
    return pageOfHost(new URL(origin).hostname) !== null;
  } catch {
    return false;
  }
};

const forbidden = (headers: Record<string, string> = {}) =>
  new Response('Forbidden', { status: 403, headers });

const corsFor = (request: Request, origin: string): Record<string, string> => ({
  'access-control-allow-origin': origin,
  'access-control-allow-credentials': 'true',
  'access-control-allow-methods': 'POST',
  'access-control-allow-headers':
    request.headers.get('access-control-request-headers') ?? '',
  'access-control-max-age': '600',
  vary: 'Origin',
});

const withHeaders = (response: Response, more: Record<string, string>) => {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(more)) headers.set(name, value);
  return new Response(response.body, { status: response.status, headers });
};

export const apiOver = (options: ApiOptions) => {
  const { store, guard, minCli, releases } = options;
  const heartbeat = server(
    HeartbeatApi,
    Layer.mergeAll(heartbeatHandlers(store, releases), guard),
  );
  const hub = server(
    HubApi,
    Layer.mergeAll(
      hubHandlers(store, minCli, releases, options.restart, options.nudge),
      guard,
    ),
  );
  const allowed = allowsOrigin(options.origins);
  const authBody = JSON.stringify(
    Schema.encodeSync(AuthInfo.schema)(options.authInfo),
  );

  const heartbeatCall = (request: Request) => {
    if (request.headers.get('origin') !== null) return forbidden();
    const outdated = outdatedLine(request.headers.get(VERSION_HEADER), minCli);
    return outdated === null
      ? heartbeat(request)
      : new Response(outdated, {
          status: UPGRADE_REQUIRED,
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        });
  };

  const hubCall = async (request: Request) => {
    const origin = request.headers.get('origin');
    if (origin !== null && isHubOnPhone(origin)) return hub(request);
    if (origin !== null && (!allowed(origin) || isPageOrigin(origin)))
      return forbidden({ vary: 'Origin' });
    const cors: Record<string, string> =
      origin === null ? { vary: 'Origin' } : corsFor(request, origin);
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: cors });
    return withHeaders(await hub(request), cors);
  };

  return (request: Request): Promise<Response> | Response | null => {
    const pathname = new URL(request.url).pathname.replace(/\/+$/, '');
    if (pathname === AUTH_PATH && request.method === 'GET')
      return new Response(authBody, {
        headers: {
          'content-type': 'application/json',
          'access-control-allow-origin': '*',
        },
      });
    if (pathname === HEARTBEAT_PATH) return heartbeatCall(request);
    if (pathname === HUB_PATH) return hubCall(request);
    return null;
  };
};

export interface ApiOptions {
  readonly store: ApiStore;
  readonly guard: ReturnType<typeof auth.rpc>;
  readonly authInfo: AuthInfo;
  readonly origins: ReadonlyArray<string>;
  readonly minCli: string | null;
  readonly releases: ReleaseList;
  readonly restart: Restart;
  readonly nudge: Nudge;
}

export type { ApiStore } from './store.js';
