import type { PageCache } from '../platform/index.ts';

export const kept = async (
  cache: PageCache | undefined,
  shared: string,
  build: string,
  url: URL,
  draw: () => Promise<Response>,
): Promise<Response> => {
  if (!cache) return draw();
  const key = new Request(
    `${url.origin}/_kabuki/cache/${encodeURIComponent(build)}${url.pathname}${url.search}`,
  );
  const hit = await cache.match(key);
  if (hit) {
    const response = new Response(hit.body, hit);
    response.headers.set('cache-control', shared);
    return response;
  }
  const response = await draw();
  if (response.headers.get('cache-control') !== shared) return response;
  await cache.put(key, response.clone());
  return response;
};
