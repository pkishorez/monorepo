import type { Handler, Host, PageCache, Platform } from '../contract/index.ts';

export interface NitroOptions {
  /** Nitro's preset, as its docs name it, such as `cloudflare_module`, `vercel` or `node_server`. */
  readonly preset: string;
}

const onWorkerd = (preset: string) => preset.startsWith('cloudflare');

/** Any Nitro preset, for `start({ platform: nitro({ preset }) })` beside Nitro's own `nitro()`. */
export const nitro = ({ preset }: NitroOptions): Platform => ({
  name: `nitro:${preset}`,
  conditions: onWorkerd(preset)
    ? [
        'workerd',
        'worker',
        'edge-light',
        'module',
        'browser',
        'import',
        'default',
      ]
    : ['node', 'import', 'module', 'default'],
  serve: { from: '@kestack/kabuki/start/server', name: 'serveNitro' },
  config: { nitro: { preset } },
});

interface OnCloudflare {
  readonly runtime?: { readonly cloudflare?: { readonly env?: unknown } };
}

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

/** Start's handler as Nitro's SSR entry: what the server's entry default-exports. */
export const serve = (handler: Handler) => ({
  fetch: (request: Request): Promise<Response> => {
    const env =
      (request as OnCloudflare).runtime?.cloudflare?.env ?? process.env;
    const cache = theCache();
    const files = theFiles(env, request);
    return handler.fetch(request, {
      env,
      ...(cache && { cache }),
      ...(files && { files }),
    });
  },
});
