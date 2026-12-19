import contracts from '@kestack/connect-contracts/contracts.json' with { type: 'json' };
import { forConnectServer } from './rpc/for-connect-server/index.ts';
import { forConnectUi } from './rpc/for-connect-ui/index.ts';
import { forLauncher } from './rpc/for-launcher/index.ts';

const routes = [forLauncher, forConnectServer, forConnectUi];

export default {
  async fetch(request: Request): Promise<Response> {
    const asked = new URL(request.url).pathname.replace(/\/$/, '');
    if (asked === '/contracts.json') return Response.json(contracts);
    const route = routes.find(({ path }) => path === asked);
    return route === undefined
      ? new Response('Not found', { status: 404 })
      : route.answer(request);
  },
};
