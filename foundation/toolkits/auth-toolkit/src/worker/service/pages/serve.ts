import type { BrowserReads } from '../browser/index.js';
import type { Brand } from '../shared/index.js';
import { AUTH_PAGES } from '../../../shared/index.js';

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
  /** With the Authorization Server Role on: every Scope, in words. */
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

const PAGE_PATHS = new Set<string>(['/', ...Object.values(AUTH_PAGES)]);

const decodeBase64 = (value: string) =>
  Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

const bodyOf = (asset: EmbeddedAsset) =>
  'body' in asset ? asset.body : decodeBase64(asset.base64);

const assetResponse = (pathname: string, asset: EmbeddedAsset) =>
  new Response(bodyOf(asset), {
    headers: {
      'content-type': asset.type,
      'cache-control': pathname.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
    },
  });

const shellResponse = (pathname: string, shell: EmbeddedAsset) =>
  new Response(bodyOf(shell), {
    status: PAGE_PATHS.has(pathname) ? 200 : 404,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-cache',
      'content-security-policy': "frame-ancestors 'none'",
      'x-frame-options': 'DENY',
      'x-content-type-options': 'nosniff',
    },
  });

export const servePages = (pages: PagesApp, request: Request): Response => {
  const { pathname } = new URL(request.url);
  const asset = pathname === SHELL ? undefined : pages.assets[pathname];
  if (asset) return assetResponse(pathname, asset);
  const shell = pages.assets[SHELL];
  const page =
    (request.method === 'GET' || request.method === 'HEAD') &&
    !/\.[^/]+$/.test(pathname);
  return shell && page
    ? shellResponse(pathname, shell)
    : new Response('Not found', { status: 404 });
};
