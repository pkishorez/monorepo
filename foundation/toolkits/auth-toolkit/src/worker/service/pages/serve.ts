import type { BrowserReads } from '../browser/index.js';
import type { Brand } from '../shared/index.js';
import { AUTH_PAGES, SHELL_BRAND_ID } from '../../../shared/index.js';

/** What the Auth Worker's pages read through its Pages API. */
export interface PagesContext {
  brand: Brand;
  /** Accounts one browser may hold. */
  maxAccounts: number;
  /** The Shared Cookie Domain without its leading dot: a page may send the
   * browser back to an app under it. */
  cookieDomain: string;
  /** The Auth Worker's own origin. */
  origin: string;
  /** With the Authorization Server Role on: the OpenID Scopes, in words. */
  oauth?: { scopes: Readonly<Record<string, string>> } | undefined;
  /** This browser's Accounts, Sign-ins, Grants and requests, for the Pages
   * API to answer each page with its data; never a token. */
  reads: BrowserReads;
}

export type Theme = 'light' | 'dark';

export type EmbeddedAsset =
  | { type: string; body: string }
  | { type: string; base64: string };

/**
 * The built pages: the App Shell at `/_shell.html` and every file it loads.
 *
 * Supplied by the built `worker` door; absent when imported from source,
 * where the host serves them.
 */
export interface PagesApp {
  assets: Readonly<Record<string, EmbeddedAsset>>;
}

export const SHELL = '/_shell.html';

export const MANIFEST = '/manifest.webmanifest';

const PAGE_PATHS = new Set<string>(['/', ...Object.values(AUTH_PAGES)]);

const decodeBase64 = (value: string) =>
  Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

const bodyOf = (asset: EmbeddedAsset) =>
  'body' in asset ? asset.body : decodeBase64(asset.base64);

const textOf = (asset: EmbeddedAsset) =>
  'body' in asset
    ? asset.body
    : new TextDecoder().decode(decodeBase64(asset.base64));

const assetResponse = (pathname: string, asset: EmbeddedAsset) =>
  new Response(bodyOf(asset), {
    headers: {
      'content-type': asset.type,
      'cache-control': pathname.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
    },
  });

const scriptJson = (value: unknown) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const attribute = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export const brandedShell = (shell: string, brand: Brand): string =>
  shell
    .replace(
      /(<meta name="apple-mobile-web-app-title" content=")[^"]*(")/,
      (_, start: string, end: string) =>
        `${start}${attribute(brand.name)}${end}`,
    )
    .replace(
      '</head>',
      () =>
        `<script type="application/json" id="${SHELL_BRAND_ID}">${scriptJson({
          name: brand.name,
          logo: brand.logo ?? null,
          accent: brand.accent ?? null,
        })}</script></head>`,
    );

export const brandedManifest = (manifest: string, brand: Brand): string => {
  const built = JSON.parse(manifest) as Record<string, unknown>;
  return JSON.stringify({ ...built, name: brand.name, short_name: brand.name });
};

const shellResponse = (pathname: string, shell: string) =>
  new Response(shell, {
    status: PAGE_PATHS.has(pathname) || pathname === SHELL ? 200 : 404,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-cache',
      'content-security-policy': "frame-ancestors 'none'",
      'x-frame-options': 'DENY',
      'x-content-type-options': 'nosniff',
    },
  });

export const servePages = (pages: PagesApp, brand: Brand) => {
  const embedded = pages.assets[SHELL];
  const shell = embedded && brandedShell(textOf(embedded), brand);
  const built = pages.assets[MANIFEST];
  const manifest = built && {
    type: built.type,
    body: brandedManifest(textOf(built), brand),
  };
  return (request: Request): Response => {
    const { pathname } = new URL(request.url);
    const asset =
      pathname === SHELL
        ? undefined
        : pathname === MANIFEST
          ? manifest
          : pages.assets[pathname];
    if (asset) return assetResponse(pathname, asset);
    const page =
      (request.method === 'GET' || request.method === 'HEAD') &&
      (pathname === SHELL || !/\.[^/]+$/.test(pathname));
    return shell !== undefined && page
      ? shellResponse(pathname, shell)
      : new Response('Not found', { status: 404 });
  };
};
