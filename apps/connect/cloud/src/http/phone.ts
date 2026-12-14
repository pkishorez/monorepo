import { isHubOnPhone } from '@kestack/connect-plugin-contract/shared';

const METHODS = 'GET, HEAD, POST, PUT, PATCH, DELETE';

export const phoneOriginOf = (request: Request): string | null => {
  const origin = request.headers.get('origin');
  return origin !== null && isHubOnPhone(origin) ? origin : null;
};

const shared = (origin: string): Record<string, string> => ({
  'access-control-allow-origin': origin,
  vary: 'Origin',
});

const preflight = (request: Request, origin: string) =>
  new Response(null, {
    status: 204,
    headers: {
      ...shared(origin),
      'access-control-allow-methods': METHODS,
      'access-control-allow-headers':
        request.headers.get('access-control-request-headers') ?? '',
      'access-control-max-age': '600',
    },
  });

const withCors = (response: Response, origin: string) => {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(shared(origin)))
    headers.set(name, value);
  headers.set('access-control-expose-headers', '*');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

const withoutCookie = (request: Request) => {
  const headers = new Headers(request.headers);
  headers.delete('cookie');
  return new Request(request, { headers });
};

export const fromPhone = async (
  request: Request,
  origin: string,
  answer: (request: Request) => Promise<Response> | Response,
): Promise<Response> =>
  request.method === 'OPTIONS'
    ? preflight(request, origin)
    : withCors(await answer(withoutCookie(request)), origin);
