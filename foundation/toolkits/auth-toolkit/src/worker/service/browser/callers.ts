const PAGES_ONLY = new Set([
  '/sign-ins',
  '/grants',
  '/list-sessions',
  '/revoke-session',
  '/revoke-sessions',
  '/revoke-other-sessions',
  '/sign-ins/revoke',
  '/sign-ins/revoke-others',
  '/sign-ins/note',
  '/grants/note',
  '/grants/revoke',
  '/device/answer',
  '/consent/answer',
  '/device/approve',
  '/device/deny',
  '/oauth2/consent',
]);

const OAUTH_OPEN = new Set([
  '/oauth2/authorize',
  '/oauth2/token',
  '/oauth2/consent',
  '/oauth2/continue',
  '/oauth2/revoke',
  '/oauth2/introspect',
  '/oauth2/userinfo',
  '/oauth2/end-session',
  '/oauth2/end-session/confirm',
]);

const isClosed = (apiPath: string) =>
  /^\/(?:admin\/)?oauth2\//.test(apiPath) && !OAUTH_OPEN.has(apiPath);

const DEVICES_ONLY = new Set(['/device/code', '/device/token']);

const fromBrowser = (request: Request) =>
  request.headers.has('origin') || request.headers.has('sec-fetch-site');

const fromOwnPages = ({ method, headers }: Request, origin: string) => {
  const from = headers.get('origin');
  const site = headers.get('sec-fetch-site');
  return from === null && method === 'GET'
    ? site === 'same-origin' || site === 'none'
    : from === origin;
};

const refused = (message: string, error = 'forbidden', status = 403) =>
  new Response(JSON.stringify({ error, message }), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
  });

export const refuseCaller = (
  request: Request,
  apiPath: string,
  origin: string,
): Response | undefined => {
  if (isClosed(apiPath)) return refused('Not found.', 'not_found', 404);
  if (DEVICES_ONLY.has(apiPath) && fromBrowser(request)) {
    return refused('Device Login is for programs, not pages.');
  }
  if (
    PAGES_ONLY.has(apiPath) &&
    fromBrowser(request) &&
    !fromOwnPages(request, origin)
  ) {
    return refused('Only the Auth Worker’s own pages may do that.');
  }
  return undefined;
};
