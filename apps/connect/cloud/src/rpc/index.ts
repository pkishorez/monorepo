import contracts from '@kestack/connect-contracts/contracts.json' with { type: 'json' };
import { handlersForConnectServer } from './for-connect-server/index.ts';
import { handlersForConnectUi } from './for-connect-ui/index.ts';
import { handlersForLauncher } from './for-launcher/index.ts';

export const cloudHandler = (
  ...given: Parameters<typeof handlersForLauncher>
) => {
  const routes = [
    handlersForLauncher(...given),
    handlersForConnectServer(...given),
    handlersForConnectUi(...given),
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
