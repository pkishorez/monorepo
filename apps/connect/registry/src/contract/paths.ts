import { Schema } from 'effect';
import {
  ICON_FILE,
  PACKAGE_FILE,
  SERVER_FILE,
  UI_CSS_FILE,
  UI_FILE,
  UI_HTML_FILE,
} from '@kestack/connect-plugin';

export const REGISTRY_RPC_PATH = '/registry/rpc';

export const PACKAGES_PATH = '/registry/packages';

export const IMMUTABLE = 'public, max-age=31536000, immutable';

export const RegistryFileName = Schema.Literals([
  PACKAGE_FILE,
  SERVER_FILE,
  UI_FILE,
  UI_CSS_FILE,
  UI_HTML_FILE,
  ICON_FILE,
]);
export type RegistryFileName = typeof RegistryFileName.Type;

const isFileName = Schema.is(RegistryFileName);

const HASH = /^[a-f0-9]{64}$/;

const trimmed = (base: string) => base.replace(/\/+$/, '');

export const filePath = (hash: string, file: RegistryFileName) =>
  `${PACKAGES_PATH}/${hash}/${file}`;

export const fileUrl = (base: string, hash: string, file: RegistryFileName) =>
  `${trimmed(base)}${filePath(hash, file)}`;

export const rpcUrl = (base: string) => `${trimmed(base)}${REGISTRY_RPC_PATH}`;

export const isRpcPath = (pathname: string) =>
  pathname === REGISTRY_RPC_PATH || pathname === `${REGISTRY_RPC_PATH}/`;

export const fileOfPath = (
  pathname: string,
): { readonly hash: string; readonly file: RegistryFileName } | null => {
  if (!pathname.startsWith(`${PACKAGES_PATH}/`)) return null;
  const parts = pathname.slice(PACKAGES_PATH.length + 1).split('/');
  if (parts.length !== 2) return null;
  const [hash, file] = parts as [string, string];
  return HASH.test(hash) && isFileName(file) ? { hash, file } : null;
};

const TYPES: Readonly<Record<string, string>> = {
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  html: 'text/html; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
};

const ACTIVE = ['text/html', 'image/svg+xml'];

export const contentTypeOf = (file: string) =>
  TYPES[file.slice(file.lastIndexOf('.') + 1)] ?? 'application/octet-stream';

export interface RegistryFile {
  readonly body: Uint8Array | ReadableStream;
  readonly size: number;
  readonly contentType: string;
  readonly cacheControl: string;
}

export const fileResponse = (file: RegistryFile | null): Response => {
  if (file === null) return new Response('Not found', { status: 404 });
  const headers = new Headers({
    'content-type': file.contentType,
    'content-length': String(file.size),
    'cache-control': file.cacheControl,
    'x-content-type-options': 'nosniff',
  });
  if (ACTIVE.some((type) => file.contentType.startsWith(type)))
    headers.set('content-security-policy', 'sandbox');
  const body =
    file.body instanceof Uint8Array ? new Uint8Array(file.body) : file.body;
  return new Response(body, { headers });
};
