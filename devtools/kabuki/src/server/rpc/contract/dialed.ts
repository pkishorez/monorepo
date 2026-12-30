import { CONNECT_PATH, PROTOCOL } from './wire.ts';
import type { SessionKind } from './line.ts';
import type { Refusal } from './wire.ts';

export interface Dialed {
  readonly name: string;
  readonly url: string;
  readonly app: string;
  readonly kind: SessionKind;
  readonly isOnFakes: boolean;
  readonly environment: string;
  readonly takeOver: boolean;
  readonly protocol: number;
}

export const DEVTOOLS_PATH = '/__devtools';

const ASKED = 'kabuki-session';

const TAKE_OVER = 'take-over';

const TOKEN = 'token';

const KIND = 'kind';

const ON_FAKES = 'on-fakes';

const VERSION = 'protocol';

const BEARER = /^Bearer\s+(.+)$/i;

export const askedIn = (page: string): string | undefined => {
  try {
    return new URL(page).searchParams.get(ASKED) || undefined;
  } catch {
    return undefined;
  }
};

export const DEFAULT_ENVIRONMENT = 'default';

export const dialUrl = (
  server: string,
  dialed: Dialed,
  token?: string,
): string => {
  const base = URL.canParse(server)
    ? new URL(server)
    : new URL(server, dialed.url);
  const url = new URL(base.pathname.replace(/\/$/, '') + CONNECT_PATH, base);
  if (url.protocol === 'http:') url.protocol = 'ws:';
  if (url.protocol === 'https:') url.protocol = 'wss:';
  url.searchParams.set('name', dialed.name);
  url.searchParams.set('url', dialed.url);
  url.searchParams.set('app', dialed.app);
  url.searchParams.set(KIND, dialed.kind);
  url.searchParams.set('environment', dialed.environment);
  url.searchParams.set(VERSION, String(dialed.protocol));
  if (dialed.isOnFakes) url.searchParams.set(ON_FAKES, '1');
  if (dialed.takeOver) url.searchParams.set(TAKE_OVER, '1');
  if (token !== undefined) url.searchParams.set(TOKEN, token);
  return url.toString();
};

export const dialedOf = (requested: string): Dialed => {
  const query = new URL(requested, 'http://devtools').searchParams;
  const app = query.get('app') ?? '';
  return {
    app,
    kind: query.get(KIND) === 'Program' ? 'Program' : 'Page',
    isOnFakes: query.get(ON_FAKES) === '1',
    url: query.get('url') ?? '',
    name: query.get('name') || app || 'kabuki',
    environment: query.get('environment') || DEFAULT_ENVIRONMENT,
    takeOver: query.get(TAKE_OVER) === '1',
    protocol: Number(query.get(VERSION) ?? 0) || 0,
  };
};

export const versionRefusal = (protocol: number): Refusal | null =>
  protocol < PROTOCOL ? 'PageOlder' : protocol > PROTOCOL ? 'PageNewer' : null;

export const tokenAsked = (
  requested: string,
  authorization: string | undefined,
): string | undefined =>
  BEARER.exec(authorization ?? '')?.[1] ??
  (new URL(requested, 'http://devtools').searchParams.get(TOKEN) || undefined);

export const isSameToken = (given: string | undefined, kept: string) => {
  const a = new TextEncoder().encode(given ?? '');
  const b = new TextEncoder().encode(kept);
  let differs = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) differs |= (a[i] ?? 0) ^ b[i]!;
  return given !== undefined && differs === 0;
};
