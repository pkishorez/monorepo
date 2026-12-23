import contracts from '@kestack/connect-contracts/contracts.json' with { type: 'json' };
import { appFilesHandler } from './http/app-files/index.ts';
import { handlersForEveryPart } from './rpc/index.ts';

export const cloudHandler = (
  ...given: Parameters<typeof handlersForEveryPart>
) => {
  const routes = handlersForEveryPart(...given);
  const appFiles = appFilesHandler(given[1]);
  return async (request: Request): Promise<Response> => {
    const asked = new URL(request.url).pathname;
    if (asked.startsWith(appFiles.prefix)) return appFiles.answer(request);
    const path = asked.replace(/\/$/, '');
    if (path === '/contracts.json') return Response.json(contracts);
    const route = routes.find((handlers) => handlers.path === path);
    return route === undefined
      ? new Response('Not found', { status: 404 })
      : route.answer(request);
  };
};
