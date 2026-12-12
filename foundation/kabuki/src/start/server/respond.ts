export const SHARED = 'public, max-age=0, s-maxage=31536000, no-transform';
export const PRIVATE = 'private, no-store, no-transform';

export const html = (body: string, status: number, cache: string) =>
  new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': cache,
    },
  });

export const permanent = (location: string) =>
  new Response(null, { status: 308, headers: { location } });

export const found = (location: string) =>
  new Response(null, {
    status: 302,
    headers: { location, 'cache-control': PRIVATE },
  });

export const notAllowed = () =>
  new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });

export const broken = () =>
  html(
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Something went wrong</title></head><body><h1>Something went wrong</h1><p>This page could not be drawn. Try again in a moment.</p></body></html>',
    500,
    PRIVATE,
  );

export const headOf = (response: Response) =>
  new Response(null, {
    status: response.status,
    headers: response.headers,
  });
