import type { Layer } from 'effect';
import type { Callers, GuardService } from '@kestack/auth-toolkit/server';
import type { Computers } from '../services/computers/contract/index.ts';
import type { Releases } from '../services/releases/contract/index.ts';
import { downloads } from './downloads/index.ts';
import { handlersForCloudUi } from './rpc/for-cloud-ui/index.ts';
import { handlersForConnectServer } from './rpc/for-connect-server/index.ts';
import { handlersForConnectUi } from './rpc/for-connect-ui/index.ts';
import { handlersForLauncher } from './rpc/for-launcher/index.ts';

const COMPUTERS: Callers = {
  websites: 'none',
  apps: ['connect'],
  thirdParties: 'none',
};

export const cloudHandler = ({
  site,
  guardFor,
  services,
}: {
  readonly site: string;
  readonly guardFor: (callers: Callers) => GuardService;
  readonly services: Layer.Layer<Computers | Releases>;
}) => {
  const computers = guardFor(COMPUTERS);
  const pages = guardFor({
    websites: [site],
    apps: ['connect-phone'],
    thirdParties: 'none',
  });
  const parts = [
    handlersForLauncher(computers, services),
    handlersForConnectServer(computers, services),
    handlersForCloudUi(pages, services),
    handlersForConnectUi(pages, services),
  ];
  const files = downloads(services);
  return async (request: Request): Promise<Response> => {
    const asked = new URL(request.url).pathname;
    if (asked.startsWith(files.prefix)) return files.answer(request);
    const path = asked.replace(/\/$/, '');
    const part = parts.find((handlers) => handlers.path === path);
    return part === undefined
      ? new Response('Not found', { status: 404 })
      : part.answer(request);
  };
};
