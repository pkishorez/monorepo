import { Effect, Option, Schema } from 'effect';
import { ICON_FILE } from '@kestack/connect-protocol/package';
import {
  connectHost,
  type PageAt,
  pageOfHost,
} from '@kestack/connect-protocol/forward';
import { PAGE_HEADER, PAGE_PREFIX } from '../rpc/reach/contract/index.ts';
import { cloudPackages, fromR2, type R2Like } from '../db/index.js';
import type { PageBuild } from './build.ts';
import { WORKER_PATH, workerScript } from './offline.ts';
import { ICON_PATH, MANIFEST_PATH, shellHtml } from './shell.tsx';

export interface PageEnv {
  readonly ASSETS?: { readonly fetch: (request: Request) => Promise<Response> };
  readonly CATALOG?: string;
  readonly PLUGIN_PACKAGES?: R2Like;
}

const IMMUTABLE = 'public, max-age=31536000, immutable';
const FRESH = 'no-cache';
const BACKGROUND = '#0a0a0a';

const CatalogTitles = Schema.fromJsonString(
  Schema.Record(
    Schema.String,
    Schema.Struct({
      hash: Schema.String,
      title: Schema.optionalKey(Schema.String),
      files: Schema.optionalKey(
        Schema.Struct({ [ICON_FILE]: Schema.optionalKey(Schema.String) }),
      ),
    }),
  ),
);
type Catalog = typeof CatalogTitles.Type;

const catalogs = new Map<string, Catalog>();

const catalogOf = (text: string | undefined): Catalog => {
  if (text === undefined) return {};
  const known = catalogs.get(text);
  if (known !== undefined) return known;
  const read = Option.getOrElse(
    Schema.decodeUnknownOption(CatalogTitles)(text),
    (): Catalog => ({}),
  );
  catalogs.set(text, read);
  return read;
};

const titled = (name: string) =>
  name
    .split('-')
    .filter((word) => word !== '')
    .map((word) => `${word[0]!.toUpperCase()}${word.slice(1)}`)
    .join(' ');

const headersOf = (
  type: string,
  cache: string,
  more: Readonly<Record<string, string>> = {},
) => ({
  'content-type': type,
  'cache-control': cache,
  'x-content-type-options': 'nosniff',
  vary: PAGE_HEADER,
  ...more,
});

const answer = (
  request: Request,
  body: BodyInit | null,
  status: number,
  headers: Readonly<Record<string, string>>,
) => new Response(request.method === 'HEAD' ? null : body, { status, headers });

const notFound = (request: Request) =>
  answer(
    request,
    'Not found',
    404,
    headersOf('text/plain; charset=utf-8', FRESH),
  );

const pathOf = (url: URL, forwarded: boolean): string | null => {
  if (!forwarded) return url.pathname;
  if (url.pathname === PAGE_PREFIX) return '/';
  return url.pathname.startsWith(`${PAGE_PREFIX}/`)
    ? url.pathname.slice(PAGE_PREFIX.length)
    : null;
};

const isFile = (path: string) =>
  /\.[a-z0-9]+$/i.test(path.split('/').at(-1) ?? '');

const defaultIcon = (title: string) => {
  const letter = (title.trim()[0] ?? '?').toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="${BACKGROUND}"/><text x="256" y="256" dy="0.35em" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="280" font-weight="600" fill="#fafafa">${letter.replace(/[<>&"]/g, '')}</text></svg>`;
};

const manifestOf = (page: PageAt, title: string) => ({
  id: '/',
  name: title,
  short_name: title,
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: BACKGROUND,
  theme_color: BACKGROUND,
  icons: [
    { src: ICON_PATH, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
  ],
  related_applications: [],
  description: `${title}, from your Computers, on ${connectHost(page)}`,
});

const iconOf = async (
  env: PageEnv,
  catalog: Catalog,
  page: PageAt,
): Promise<Response | null> => {
  const entry = page.owner === null ? catalog[page.plugin] : undefined;
  if (
    entry?.files?.[ICON_FILE] === undefined ||
    env.PLUGIN_PACKAGES === undefined
  )
    return null;
  const found = await Effect.runPromise(
    cloudPackages(fromR2(env.PLUGIN_PACKAGES))
      .file(entry.hash, ICON_FILE)
      .pipe(Effect.orElseSucceed(() => null)),
  );
  return found === null
    ? null
    : new Response(found.body as BodyInit, {
        headers: headersOf('image/svg+xml', 'public, max-age=3600'),
      });
};

const assetOf = async (
  request: Request,
  env: PageEnv,
  url: URL,
  path: string,
): Promise<Response> => {
  if (env.ASSETS === undefined) return notFound(request);
  const found = await env.ASSETS.fetch(
    new Request(new URL(path, url.origin), { method: request.method }),
  );
  if (!found.ok) return notFound(request);
  const type = found.headers.get('content-type') ?? 'application/octet-stream';
  return new Response(request.method === 'HEAD' ? null : found.body, {
    status: 200,
    headers: headersOf(type, IMMUTABLE),
  });
};

export const pageServer =
  (build: PageBuild) =>
  async (request: Request, env: PageEnv): Promise<Response> => {
    const url = new URL(request.url);
    const asked = request.headers.get(PAGE_HEADER);
    const page = pageOfHost(asked ?? url.hostname);
    const path = pathOf(url, asked !== null);
    if (page === null || path === null) return notFound(request);
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return new Response('Method not allowed', {
        status: 405,
        headers: { allow: 'GET, HEAD' },
      });
    const catalog = catalogOf(env.CATALOG);
    const title =
      (page.owner === null ? catalog[page.plugin]?.title : undefined) ??
      titled(page.plugin);
    if (path === WORKER_PATH)
      return answer(
        request,
        workerScript(build),
        200,
        headersOf('text/javascript; charset=utf-8', FRESH),
      );
    if (path === MANIFEST_PATH)
      return answer(
        request,
        JSON.stringify(manifestOf(page, title)),
        200,
        headersOf('application/manifest+json', FRESH),
      );
    if (path === ICON_PATH)
      return (
        (await iconOf(env, catalog, page)) ??
        answer(
          request,
          defaultIcon(title),
          200,
          headersOf('image/svg+xml', 'public, max-age=3600'),
        )
      );
    if (path.startsWith('/assets/')) return assetOf(request, env, url, path);
    if (isFile(path)) return notFound(request);
    return answer(
      request,
      shellHtml(build, title),
      200,
      headersOf('text/html; charset=utf-8', FRESH, {
        'content-security-policy': `frame-ancestors 'self' https://${connectHost(page)}`,
        'referrer-policy': 'strict-origin-when-cross-origin',
      }),
    );
  };
