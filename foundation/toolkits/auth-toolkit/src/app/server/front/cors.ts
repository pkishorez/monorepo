import { websiteList } from '../callers/index.js';
import type { Guard } from '../contract/index.js';

const METHODS = 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS';

export const corsOf = ({ callers }: Guard) => {
  const isListed = websiteList(callers.websites);
  return (request: Request): Readonly<Record<string, string>> => {
    const origin = request.headers.get('origin');
    if (origin === null) return { vary: 'Origin' };
    return {
      vary: 'Origin',
      'access-control-expose-headers': 'WWW-Authenticate',
      ...(isListed(origin)
        ? {
            'access-control-allow-origin': origin,
            'access-control-allow-credentials': 'true',
          }
        : { 'access-control-allow-origin': '*' }),
    };
  };
};

export const isPreflight = (request: Request) =>
  request.method === 'OPTIONS' &&
  request.headers.has('access-control-request-method');

export const preflight = (
  request: Request,
  cors: Readonly<Record<string, string>>,
): Response => {
  const asked = request.headers.get('access-control-request-headers');
  return new Response(null, {
    status: 204,
    headers: {
      ...cors,
      vary: 'Origin, Access-Control-Request-Headers',
      'access-control-allow-methods': METHODS,
      ...(asked !== null && { 'access-control-allow-headers': asked }),
      'access-control-max-age': '600',
    },
  });
};
