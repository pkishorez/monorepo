import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth';
import { resolveApps, type Apps, type KnownApp } from './apps.js';

type Awaitable<T> = T | Promise<T>;

export interface Brand {
  name: string;
  logo?: string | undefined;
  accent?: string | undefined;
}

export interface Candidate {
  email: string;
  name: string;
}

/** What `fakeGoogle()` gives in place of Google's client. */
export interface FakeGoogle {
  readonly _tag: 'FakeGoogle';
  readonly plugin: BetterAuthPlugin;
}

export type Google =
  | FakeGoogle
  | { readonly clientId: string; readonly clientSecret: string };

export const isFakeGoogle = (google: Google): google is FakeGoogle =>
  '_tag' in google;

/** How a person signs in, and who may. */
export interface SignInConfig {
  /** Google's OAuth client, or `fakeGoogle()` on a developer's machine. */
  google: Google;
  /**
   * The User Admission Policy: `false` refuses the identity.
   *
   * Asked about whoever is about to register, link, or sign in with Google.
   */
  admit?: ((user: Candidate) => Awaitable<boolean>) | undefined;
  /** Accounts one browser may hold; 5 unless given. */
  maxAccounts?: number | undefined;
}

export interface AuthWorkerConfig {
  /** The Auth Worker's own public URL. */
  url: string;
  /**
   * The better-auth secret.
   *
   * Rotating it signs every User out.
   */
  secret: string;
  /** The Primary Database: `d1(env.DB)`, or `memory()` in tests. */
  database: BetterAuthOptions['database'];
  /**
   * What the pages show.
   *
   * `name` is the product's, as in "Sign in to {name}". `logo` is an image URL,
   * the favicon too. `accent` is one CSS colour, for the primary button.
   */
  brand: Brand;
  /**
   * The Shared Cookie Domain, e.g. `.example.com`.
   *
   * Every origin under it is trusted; no other origin is.
   */
  cookieDomain: string;
  /** How a person signs in, and who may. */
  signIn: SignInConfig;
  /**
   * Your own apps that are not websites, by id: `App.Cli(...)` or
   * `App.Native(...)`.
   *
   * No other program can sign in. A Sign-in keeps its app's id, and a Guard
   * lists the ids it lets in, so an id never changes once people use the app.
   */
  apps?: Readonly<Record<string, KnownApp>> | undefined;
  /**
   * The addresses of the APIs other people's apps may ask for, each the
   * `address` of its Guard.
   *
   * What each may give, and the words for it, come from the API itself. Absent
   * or empty, the Authorization Server Role is off.
   */
  thirdPartyApis?: ReadonlyArray<string> | undefined;
  /**
   * Connects better-auth's hosted dashboard.
   *
   * Blank leaves it off.
   */
  dashApiKey?: string | undefined;
}

export const DEFAULT_MAX_ACCOUNTS = 5;

export const COOKIE_CACHE_SECONDS = 300;

export const OPENID_SCOPES: Readonly<Record<string, string>> = {
  openid: 'Know who you are',
  profile: 'See your name and picture',
  email: 'See your email address',
  offline_access: 'Stay connected when you are not using it',
};

const fail = (message: string): never => {
  throw new Error(`authWorker: ${message}`);
};

const parseUrl = (value: string, field: string) => {
  try {
    return new URL(value);
  } catch {
    return fail(`${field} must be an absolute URL, got "${value}".`);
  }
};

const isUnder = (hostname: string, domain: string) =>
  hostname === domain || hostname.endsWith(`.${domain}`);

export interface Resolved {
  config: AuthWorkerConfig;
  origin: string;
  domain: string;
  maxAccounts: number;
  apps: Apps;
  thirdPartyApis: ReadonlyArray<string>;
  isTrustedOrigin: (origin: string | null) => boolean;
}

export const resolveConfig = (config: AuthWorkerConfig): Resolved => {
  const url = parseUrl(config.url, 'url');
  if (!config.secret) fail('secret is required.');
  if (!config.brand?.name?.trim()) fail('brand.name is required.');

  const domain = config.cookieDomain?.trim().replace(/^\./, '').toLowerCase();
  if (!domain || domain.includes('/') || domain.includes(':')) {
    fail(`cookieDomain must be a domain such as ".example.com".`);
  }
  if (!isUnder(url.hostname, domain!)) {
    fail(`url's host ${url.hostname} is not under cookieDomain ${domain}.`);
  }

  const maxAccounts = config.signIn.maxAccounts ?? DEFAULT_MAX_ACCOUNTS;
  if (!Number.isSafeInteger(maxAccounts) || maxAccounts < 1) {
    fail('signIn.maxAccounts must be a positive integer.');
  }

  const thirdPartyApis = [...new Set(config.thirdPartyApis ?? [])];
  for (const address of thirdPartyApis) parseUrl(address, 'thirdPartyApis');

  const protocols = new Set(['https:', url.protocol]);
  const isTrustedOrigin = (origin: string | null) => {
    if (!origin || origin === 'null') return false;
    try {
      const parsed = new URL(origin);
      return (
        parsed.origin === origin &&
        protocols.has(parsed.protocol) &&
        isUnder(parsed.hostname, domain!)
      );
    } catch {
      return false;
    }
  };

  return {
    config,
    origin: url.origin,
    domain: domain!,
    maxAccounts,
    apps: resolveApps(config.apps),
    thirdPartyApis,
    isTrustedOrigin,
  };
};

export const trustedOriginPatterns = ({ origin, domain }: Resolved) => {
  const schemes = new Set(['https', new URL(origin).protocol.slice(0, -1)]);
  return [
    origin,
    ...[...schemes].flatMap((scheme) => [
      `${scheme}://${domain}`,
      `${scheme}://*.${domain}`,
    ]),
  ];
};
