const CLOUD_ASKS_FOR_THE_SHELL_AT = '/_shell.html';

const isPage = (request: Request) =>
  (request.method === 'GET' || request.method === 'HEAD') &&
  !/\.[^/]+$/.test(new URL(request.url).pathname) &&
  (request.headers.get('accept') ?? '').includes('text/html');

const SHELL_AS_STATIC_ASSETS_SERVE_IT = '/_shell';

const shellFor = (request: Request) =>
  new Request(new URL(SHELL_AS_STATIC_ASSETS_SERVE_IT, request.url), {
    method: request.method,
    headers: { accept: 'text/html' },
  });

export const hubOver =
  (assets: Fetcher | undefined) =>
  async (request: Request): Promise<Response> => {
    if (!assets) return new Response('Not found', { status: 404 });
    if (new URL(request.url).pathname === CLOUD_ASKS_FOR_THE_SHELL_AT)
      return assets.fetch(shellFor(request));
    const answer = await assets.fetch(request);
    return answer.status === 404 && isPage(request)
      ? assets.fetch(shellFor(request))
      : answer;
  };
