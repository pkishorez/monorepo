import { partsOf } from '../app/index.ts';
import type { AnyParts, ClientAssets, StartedWith } from '../app/index.ts';
import type { MakeRenderer, Rendered, Renderer } from './pages.ts';

/** How the CDN Worker draws pages on a miss and is told to forget them: what `cloudflare(…)` from a renderer's `start/vite` gives. */
export interface CdnOptions {
  readonly kind: 'cloudflare';
  /** Where a POST purges pages: `/_kabuki/revalidate` by default. */
  readonly revalidatePath: string;
  /** The env var holding the bearer token a purge must carry: `KABUKI_REVALIDATE_SECRET` by default. */
  readonly secret: string;
  /** The env var with the zone id, for a purge in every data center: `CF_ZONE_ID` by default. */
  readonly zone: string;
  /** The env var with an API token allowed to purge that zone: `CF_PURGE_TOKEN` by default. */
  readonly purgeToken: string;
}

/** The files Cloudflare serves: `env.ASSETS`. */
export interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

/** What the CDN Worker is handed: its Static Assets and its vars. */
export type CdnEnv = { readonly ASSETS: Fetcher } & Readonly<
  Record<string, unknown>
>;

/** Where pages are kept: Cloudflare's `caches.default`. */
export interface PageCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
  delete(request: Request): Promise<boolean>;
}

/** The CDN Worker, as `virtual:kabuki/start/cdn` default-exports it. */
export interface CdnWorker {
  fetch(
    request: Request,
    env: CdnEnv,
    context?: { waitUntil(promise: Promise<unknown>): void },
  ): Promise<Response>;
}

const KEPT = 'public, max-age=0, s-maxage=31536000';
const KEPT_MISSING = 'public, max-age=0, s-maxage=60';
const PURGE_BATCH = 30;

const theCache = (): PageCache => {
  const cache = (globalThis as { caches?: { default?: PageCache } }).caches
    ?.default;
  if (!cache)
    throw new Error(
      '[@kestack/kabuki/start] the CDN Worker runs where caches.default is: on Cloudflare',
    );
  return cache;
};

const isFile = (path: string) => /\.[^/]+$/.test(path);

const pageResponse = (page: Extract<Rendered, { _tag: 'Page' }>) =>
  new Response(page.html, {
    status: page.status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': page.status === 200 ? KEPT : KEPT_MISSING,
    },
  });

const jsonResponse = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': status === 200 ? KEPT : KEPT_MISSING,
    },
  });

export const cdnWith =
  <Parts extends AnyParts>(makeRenderer: MakeRenderer<Parts>) =>
  ({
    app,
    statics,
    options,
    cache = theCache,
  }: {
    readonly app: StartedWith<Parts>;
    readonly statics?: unknown;
    readonly options: CdnOptions;
    readonly cache?: () => PageCache;
  }): CdnWorker => {
    const routes = partsOf(app).routed.routes;
    const base = routes.base as string;
    let renderer: Promise<Renderer> | undefined;
    const rendererOf = (env: CdnEnv, origin: string) =>
      (renderer ??= env.ASSETS.fetch(
        new Request(`${origin}${base}/_kabuki/start.json`),
      )
        .then(async (response) => {
          if (!response.ok)
            throw new Error(
              `[@kestack/kabuki/start] the CDN Worker reads ${base}/_kabuki/start.json, which the build writes, and it answered ${response.status}`,
            );
          const assets = (await response.json()) as ClientAssets;
          return makeRenderer({ app, statics, assets });
        })
        .catch((error: unknown) => {
          renderer = undefined;
          throw error;
        }));

    const keep = async (origin: string, page: Rendered) => {
      if (page._tag !== 'Page') return;
      const kept = cache();
      await Promise.all([
        kept.put(new Request(`${origin}${page.path}`), pageResponse(page)),
        ...Object.entries(page.data).map(([file, value]) =>
          kept.put(new Request(`${origin}${file}`), jsonResponse(value)),
        ),
      ]);
    };

    const page = async (
      request: Request,
      env: CdnEnv,
      wait: (promise: Promise<unknown>) => void,
    ) => {
      const url = new URL(request.url);
      const key = new Request(`${url.origin}${canonical(url.pathname)}`);
      const kept = url.search === '' ? await cache().match(key) : undefined;
      if (kept) return kept;
      const drawn = await (
        await rendererOf(env, url.origin)
      ).render(`${url.pathname}${url.search}`);
      if (drawn._tag === 'Redirect')
        return new Response(null, {
          status: 308,
          headers: { location: drawn.location },
        });
      if (url.search === '') wait(keep(url.origin, drawn));
      return pageResponse(drawn);
    };

    const data = async (
      request: Request,
      env: CdnEnv,
      wait: (promise: Promise<unknown>) => void,
    ) => {
      const url = new URL(request.url);
      const key = new Request(`${url.origin}${url.pathname}`);
      const kept = await cache().match(key);
      if (kept) return kept;
      const value = await (
        await rendererOf(env, url.origin)
      ).data(url.pathname);
      const answer =
        value === null
          ? jsonResponse({ error: 'NotFound' }, 404)
          : jsonResponse(value);
      wait(cache().put(key, answer.clone()));
      return answer;
    };

    const canonical = (path: string) => {
      const read = routes.read(path);
      return read._tag === 'Found' ? read.path.split('?')[0]! : path;
    };

    const urlsOf = (origin: string, path: string) => {
      const read = routes.read(path);
      if (read._tag !== 'Found') return [`${origin}${path}`];
      return [
        `${origin}${canonical(path)}`,
        ...routes
          .dataOf(read.route)
          .map((file: { readonly url: string }) => `${origin}${file.url}`),
      ];
    };

    const purgeEverywhere = async (
      env: CdnEnv,
      urls: ReadonlyArray<string>,
    ) => {
      const zone = env[options.zone];
      const token = env[options.purgeToken];
      if (typeof zone !== 'string' || typeof token !== 'string') return false;
      for (let at = 0; at < urls.length; at += PURGE_BATCH) {
        const response = await fetch(
          `https://api.cloudflare.com/client/v4/zones/${zone}/purge_cache`,
          {
            method: 'POST',
            headers: {
              authorization: `Bearer ${token}`,
              'content-type': 'application/json',
            },
            body: JSON.stringify({ files: urls.slice(at, at + PURGE_BATCH) }),
          },
        );
        if (!response.ok)
          throw new Error(
            `[@kestack/kabuki/start] Cloudflare's purge answered ${response.status}: ${await response.text()}`,
          );
      }
      return true;
    };

    const revalidate = async (request: Request, env: CdnEnv) => {
      const secret = env[options.secret];
      if (
        typeof secret !== 'string' ||
        secret === '' ||
        request.headers.get('authorization') !== `Bearer ${secret}`
      )
        return new Response('Unauthorized', { status: 401 });
      const body = (await request.json().catch(() => null)) as {
        readonly paths?: unknown;
        readonly warm?: unknown;
      } | null;
      const paths = body?.paths;
      if (
        !Array.isArray(paths) ||
        !paths.every((path): path is string => typeof path === 'string')
      )
        return new Response('Expected { paths: string[], warm?: boolean }', {
          status: 400,
        });
      const origin = new URL(request.url).origin;
      const urls = [...new Set(paths.flatMap((path) => urlsOf(origin, path)))];
      await Promise.all(urls.map((url) => cache().delete(new Request(url))));
      const everywhere = await purgeEverywhere(env, urls);
      if (body?.warm === true) {
        const drawing = await rendererOf(env, origin);
        for (const path of paths)
          await keep(origin, await drawing.render(path));
      }
      return Response.json({
        purged: urls,
        everywhere,
        warmed: body?.warm === true,
      });
    };

    return {
      fetch: async (request, env, context) => {
        const url = new URL(request.url);
        const wait = (promise: Promise<unknown>) => {
          const logged = promise.catch((error: unknown) =>
            console.error(
              '[@kestack/kabuki/start] could not keep a page',
              error,
            ),
          );
          if (context) context.waitUntil(logged);
        };
        if (
          request.method === 'POST' &&
          url.pathname === `${base}${options.revalidatePath}`
        )
          return revalidate(request, env);
        const inside =
          url.pathname === base || url.pathname.startsWith(`${base}/`);
        const rest = url.pathname.slice(base.length) || '/';
        if (request.method === 'GET' && inside) {
          if (rest.startsWith('/_data/') && rest.endsWith('.json'))
            return data(request, env, wait);
          if (!isFile(rest) && !rest.startsWith('/_kabuki/'))
            return page(request, env, wait);
        }
        return env.ASSETS.fetch(request);
      },
    };
  };
