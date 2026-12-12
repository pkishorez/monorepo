const PAGES_ONLY = new Set([
  '/sign-ins/revoke',
  '/sign-ins/revoke-others',
  '/grants/revoke',
  '/device/answer',
  '/consent/answer',
  '/device/approve',
  '/device/deny',
  '/oauth2/consent',
]);

const DEVICES_ONLY = new Set(['/device/code', '/device/token']);

const fromBrowser = (request: Request) =>
  request.headers.has('origin') || request.headers.has('sec-fetch-site');

const refused = (message: string) =>
  new Response(JSON.stringify({ error: 'forbidden', message }), {
    status: 403,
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
  if (DEVICES_ONLY.has(apiPath) && fromBrowser(request)) {
    return refused('Device Login is for programs, not pages.');
  }
  if (
    request.method === 'POST' &&
    PAGES_ONLY.has(apiPath) &&
    fromBrowser(request) &&
    request.headers.get('origin') !== origin
  ) {
    return refused('Only the Auth Worker’s own pages may do that.');
  }
  return undefined;
};
