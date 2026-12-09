import type { IncomingHttpHeaders } from 'node:http';
import {
  allowsOrigin,
  assetsOfPath,
  HEALTH,
  KEY_HEADER,
  KEY_PREFIX,
  pluginHttpOfPath,
} from '@kestack/connect-plugin/link';
import { sameSecret } from '@kestack/connect-plugin/host';
import {
  callerOfKey,
  isPagePluginName,
  pluginKey,
} from '@kestack/connect-plugin/page';

export interface Refusal {
  readonly status: number;
  readonly text: string;
}

export const EXPIRED: Refusal = {
  status: 401,
  text: 'That key has expired; ask Connect Cloud for this Connection’s key',
};

export const NEEDS_KEY: Refusal = {
  status: 401,
  text: 'This Connection needs its key',
};

export const NOT_ALLOWED: Refusal = {
  status: 403,
  text: 'This origin is not allowed',
};

export const NOT_REACHED: Refusal = {
  status: 403,
  text: 'That key cannot reach this',
};

export const MASTER = 'connect';

export type Door = 'asset' | 'http' | 'health' | 'keyed';

const offered = (header: string | ReadonlyArray<string> | undefined) =>
  (Array.isArray(header) ? header.join(',') : ((header as string) ?? ''))
    .split(',')
    .map((each) => each.trim())
    .filter((each) => each !== '');

export const pathOf = (url: string | undefined) => (url ?? '').split('?')[0];

export const doorOf = (url: string | undefined): Door => {
  const path = pathOf(url) ?? '';
  if (assetsOfPath(path) !== null) return 'asset';
  if (pluginHttpOfPath(path) !== null) return 'http';
  return path === HEALTH ? 'health' : 'keyed';
};

export const keysGiven = (headers: IncomingHttpHeaders) => [
  ...offered(headers['sec-websocket-protocol'])
    .filter((each) => each.startsWith(KEY_PREFIX))
    .map((each) => each.slice(KEY_PREFIX.length)),
  ...offered(headers[KEY_HEADER]),
];

const MOST_CALLERS = 256;

export const keyCheck = (keys: () => ReadonlyArray<string>) => {
  const made = new Map<string, Map<string, Promise<string>>>();
  const expected = (key: string, caller: string) => {
    const byCaller = made.get(key) ?? new Map<string, Promise<string>>();
    if (byCaller.size >= MOST_CALLERS) byCaller.clear();
    made.set(key, byCaller);
    const known = byCaller.get(caller);
    if (known !== undefined) return known;
    const fresh = pluginKey(key, caller);
    byCaller.set(caller, fresh);
    return fresh;
  };
  return async (given: ReadonlyArray<string>): Promise<string | null> => {
    const held = keys();
    for (const key of made.keys()) if (!held.includes(key)) made.delete(key);
    if (given.some((each) => held.some((key) => sameSecret(each, key))))
      return MASTER;
    for (const each of given) {
      const caller = callerOfKey(each);
      if (caller === null || caller === MASTER || !isPagePluginName(caller))
        continue;
      for (const key of held)
        if (sameSecret(each, await expected(key, caller))) return caller;
    }
    return null;
  };
};

const ANY_ORIGIN = { 'access-control-allow-origin': '*' };

const KEYED_HEADERS = [
  'content-type',
  'accept',
  'mcp-session-id',
  'mcp-protocol-version',
  'last-event-id',
  'traceparent',
  'tracestate',
  'b3',
  KEY_HEADER,
].join(', ');

const ANY_METHOD = 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS';

export const corsOf = (origins: ReadonlyArray<string>) => {
  const allowed = allowsOrigin(origins);
  return (door: Door, headers: IncomingHttpHeaders): Record<string, string> => {
    const origin = headers.origin;
    if (door === 'asset') return ANY_ORIGIN;
    if (origin === undefined) return { vary: 'Origin' };
    if (door === 'http')
      return {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': ANY_METHOD,
        'access-control-allow-headers':
          offered(headers['access-control-request-headers']).join(', ') ||
          KEYED_HEADERS,
        'access-control-max-age': '600',
        vary: 'Origin',
      };
    return !allowed(origin)
      ? { vary: 'Origin' }
      : {
          'access-control-allow-origin': origin,
          'access-control-allow-methods': 'GET, POST, DELETE',
          'access-control-allow-headers': KEYED_HEADERS,
          'access-control-expose-headers': 'mcp-session-id',
          'access-control-max-age': '600',
          vary: 'Origin',
        };
  };
};

export const isPreflight = (
  door: Door,
  method: string | undefined,
  headers: IncomingHttpHeaders,
) =>
  method === 'OPTIONS' &&
  (door !== 'http' ||
    (headers.origin !== undefined &&
      headers['access-control-request-method'] !== undefined));

export const originRefusal = (
  origins: ReadonlyArray<string>,
): ((door: Door, origin: string | undefined) => Refusal | null) => {
  const allowed = allowsOrigin(origins);
  return (door, origin) =>
    door !== 'asset' &&
    door !== 'http' &&
    origin !== undefined &&
    !allowed(origin)
      ? NOT_ALLOWED
      : null;
};

export const withoutKey = (
  header: string | ReadonlyArray<string> | undefined,
) => {
  const left = offered(header).filter((each) => !each.startsWith(KEY_PREFIX));
  return left.length === 0 ? undefined : left.join(', ');
};
