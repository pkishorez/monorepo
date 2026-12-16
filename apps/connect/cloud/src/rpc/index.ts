import { Layer, Schema } from 'effect';
import type { auth } from '@kestack/auth-toolkit/server';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import {
  AUTH_PATH,
  AuthInfo,
  CONTRACTS_HEADER,
  HEARTBEAT_PATH,
  HeartbeatApi,
  outdatedLine,
  readContracts,
  UPGRADE_REQUIRED,
  VERSION_HEADER,
} from '@kestack/connect-cloud-contract/heartbeat';
import { HUB_PATH, HubApi } from '@kestack/connect-cloud-contract/hub';
import type { CliRelease } from '@kestack/connect-cloud-contract/releases';
import {
  CLI_LATEST_PATH,
  type CliLatest,
} from '@kestack/connect-cloud-contract/update';
import { isHubOnPhone } from '@kestack/connect-plugin-contract/shared';
import type { Forwarder, Newest, Signer, Store } from '../services/index.js';
import { heartbeatHandlers, ToldContracts } from './heartbeat.js';
import { hubHandlers } from './hub.js';

const forbidden = () =>
  new Response('Forbidden', { status: 403, headers: { vary: 'Origin' } });

const fromHub = (request: Request) => {
  const origin = request.headers.get('origin');
  return (
    origin === null ||
    origin === new URL(request.url).origin ||
    isHubOnPhone(origin)
  );
};

export const rpcOver = (options: RpcOptions) => {
  const { store, guard, minCli, newest } = options;
  const heartbeat = server(
    HeartbeatApi,
    Layer.mergeAll(
      heartbeatHandlers(store, options.signer, newest.releases),
      guard,
    ),
    {
      services: (request) =>
        Layer.succeed(
          ToldContracts,
          readContracts(request.headers.get(CONTRACTS_HEADER)),
        ),
    },
  );
  const hub = server(
    HubApi,
    Layer.mergeAll(
      hubHandlers(store, minCli, newest, options.forwarder),
      guard,
    ),
  );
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

  const hubCall = (request: Request) =>
    fromHub(request) ? hub(request) : forbidden();

  const cliLatest = (request: Request) => {
    const release = options.cliRelease;
    if (release === null)
      return new Response('This Cloud has no Runtime to give', {
        status: 404,
      });
    const latest: CliLatest = {
      version: release.version,
      generations: newest.contracts,
      url: new URL(release.url, request.url).href,
      sha256: release.sha256,
    };
    return Response.json(latest, { headers: { 'cache-control': 'no-store' } });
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
    if (pathname === CLI_LATEST_PATH && request.method === 'GET')
      return cliLatest(request);
    if (pathname === HEARTBEAT_PATH) return heartbeatCall(request);
    if (pathname === HUB_PATH) return hubCall(request);
    return null;
  };
};

export interface RpcOptions {
  readonly store: Store;
  readonly guard: ReturnType<typeof auth.rpc>;
  readonly authInfo: AuthInfo;
  readonly minCli: string | null;
  readonly newest: Newest;
  readonly cliRelease: CliRelease | null;
  readonly forwarder: Pick<Forwarder, 'restart' | 'update' | 'nudge'>;
  readonly signer: Signer;
}
