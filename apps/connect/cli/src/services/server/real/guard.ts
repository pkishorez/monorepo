import {
  FORWARD_HEADER,
  RESTART_PATH,
  verifyForward,
} from '@kestack/connect-cloud-contract/forward';
import { AGENTS_PATH, CHATS_PATH } from '@kestack/connect-cloud-contract/agent';
import { LIVE_PATH, REPORT_PATH } from '@kestack/connect-cloud-contract/live';
import { UPDATE_PATH } from '@kestack/connect-cloud-contract/update';

export interface Refusal {
  readonly status: number;
  readonly text: string;
}

export const UNSIGNED: Refusal = {
  status: 401,
  text: 'This Computer takes only calls Cloud signed',
};

export const NOT_FOUND: Refusal = { status: 404, text: 'Not found' };

export const STARTING: Refusal = {
  status: 503,
  text: 'This Plugin is starting; try again shortly',
};

export type Door =
  | 'ui'
  | 'rpc'
  | 'mcp'
  | 'files'
  | 'restart'
  | 'live'
  | 'report'
  | 'agents'
  | 'chats'
  | 'update';

export interface Asked {
  readonly plugin: string;
  readonly door: Door;
  readonly rest: string;
  readonly query: string;
}

const PLUGIN = /^\/plugins\/([a-z0-9][a-z0-9-]{0,62})(\/[^?#]*)(\?[^#]*)?$/;

const doorOf = (rest: string): Door | null => {
  if (rest.startsWith('/ui/')) return 'ui';
  if (rest.startsWith('/files/')) return 'files';
  if (rest === '/rpc') return 'rpc';
  if (rest === '/mcp') return 'mcp';
  if (rest === RESTART_PATH) return 'restart';
  if (rest === LIVE_PATH) return 'live';
  if (rest === REPORT_PATH) return 'report';
  if (rest === AGENTS_PATH) return 'agents';
  if (rest === CHATS_PATH) return 'chats';
  if (rest === UPDATE_PATH) return 'update';
  return null;
};

const climbs = (rest: string) =>
  rest
    .split('/')
    .some((part) => /^(\.|%2e){1,2}$/i.test(part) || /%2f|%5c|\\/i.test(part));

export const askedOf = (url: string): Asked | null => {
  const found = PLUGIN.exec(url);
  if (found === null) return null;
  const rest = found[2]!;
  const door = doorOf(rest);
  return door === null || climbs(rest)
    ? null
    : { plugin: found[1]!, door, rest, query: found[3] ?? '' };
};

export const decodedOf = (part: string): string | null => {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
};

export const isSigned = async (options: {
  readonly keys: ReadonlyArray<string>;
  readonly computer: string;
  readonly method: string;
  readonly url: string;
  readonly plugin: string;
  readonly header: string | ReadonlyArray<string> | undefined;
  readonly now: number;
}) => {
  const { header } = options;
  if (typeof header !== 'string') return false;
  for (const key of options.keys)
    if (
      key !== '' &&
      (await verifyForward(
        key,
        {
          method: options.method,
          plugin: options.plugin,
          computer: options.computer,
          path: options.url,
        },
        header,
        options.now,
      ))
    )
      return true;
  return false;
};

export const SIGNATURE_HEADER = FORWARD_HEADER;
