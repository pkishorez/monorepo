import contracts from '@kestack/connect-contracts/contracts.json' with { type: 'json' };
import { forConnectServer } from './for-connect-server/index.ts';
import { forConnectUi } from './for-connect-ui/index.ts';
import { forLauncher } from './for-launcher/index.ts';

export const answering = (...given: Parameters<typeof forLauncher>) => {
  const routes = [
    forLauncher(...given),
    forConnectServer(...given),
    forConnectUi(...given),
  ];
  return async (request: Request): Promise<Response> => {
    const asked = new URL(request.url).pathname.replace(/\/$/, '');
    if (asked === '/contracts.json') return Response.json(contracts);
    const route = routes.find(({ path }) => path === asked);
    return route === undefined
      ? new Response('Not found', { status: 404 })
      : route.answer(request);
  };
};
