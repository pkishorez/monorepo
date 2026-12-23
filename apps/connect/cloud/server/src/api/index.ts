import type { Layer } from 'effect';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import contracts from '@kestack/connect-contracts/contracts.json' with { type: 'json' };
import type { Computers } from '../services/computers/contract/index.ts';
import type { Releases } from '../services/releases/contract/index.ts';
import { downloads } from './downloads/index.ts';
import { handlersForCloudUi } from './rpc/for-cloud-ui/index.ts';
import { handlersForConnectServer } from './rpc/for-connect-server/index.ts';
import { handlersForLauncher } from './rpc/for-launcher/index.ts';

export const cloudHandler = (
  guard: RpcGuard,
  services: Layer.Layer<Computers | Releases>,
) => {
  const parts = [
    handlersForLauncher(guard, services),
    handlersForConnectServer(guard, services),
    handlersForCloudUi(guard, services),
  ];
  const files = downloads(services);
  return async (request: Request): Promise<Response> => {
    const asked = new URL(request.url).pathname;
    if (asked.startsWith(files.prefix)) return files.answer(request);
    const path = asked.replace(/\/$/, '');
    if (path === '/contracts.json') return Response.json(contracts);
    const part = parts.find((handlers) => handlers.path === path);
    return part === undefined
      ? new Response('Not found', { status: 404 })
      : part.answer(request);
  };
};
