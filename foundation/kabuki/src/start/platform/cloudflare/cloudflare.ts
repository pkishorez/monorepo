import type { Handler, Host, PageCache, Platform } from '../contract/index.ts';

/** Cloudflare Workers, for `start({ platform: cloudflare() })`. */
export const cloudflare = (): Platform => ({
  name: 'cloudflare',
  conditions: [
    'workerd',
    'worker',
    'edge-light',
    'module',
    'browser',
    'import',
    'default',
  ],
  serve: { from: '@kestack/kabuki/start/server', name: 'serveCloudflare' },
  files: ({ data }) => ({
    _headers: `${data}/*\n  Cache-Control: public, max-age=31536000, immutable`,
  }),
});

const theCache = (): PageCache | undefined =>
  (globalThis as { readonly caches?: { readonly default?: PageCache } }).caches
    ?.default;

interface Assets {
  readonly fetch: (request: Request) => Promise<Response>;
}

const theFiles = (env: unknown, request: Request): Host['files'] => {
  const assets = (env as { readonly ASSETS?: Assets } | null | undefined)
    ?.ASSETS;
  if (typeof assets?.fetch !== 'function') return undefined;
  return async (path) => {
    const response = await assets.fetch(
      new Request(new URL(path, request.url)),
    );
    return response.ok ? response : undefined;
  };
};

/** Start's handler as a Worker's: what the Worker's main default-exports. */
export const serve = (handler: Handler) => ({
  fetch: (request: Request, env: unknown): Promise<Response> => {
    const cache = theCache();
    const files = theFiles(env, request);
    return handler.fetch(request, {
      env,
      ...(cache && { cache }),
      ...(files && { files }),
    });
  },
});
