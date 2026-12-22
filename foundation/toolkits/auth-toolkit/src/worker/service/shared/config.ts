import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth';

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

export type OAuthResources = Readonly<
  Record<string, Readonly<Record<string, string>>>
>;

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

export interface AuthWorkerConfig {
  /** The Auth Worker's own public URL. */
  url: string;
  /**
   * The better-auth secret.
   *
   * Rotating it signs every User out.
   */
  secret: string;
  /** Google's OAuth client, or `fakeGoogle()` on a developer's machine. */
  google: Google;
  /** The Primary Database: `d1(env.DB)`, or `memory()` in tests. */
  database: BetterAuthOptions['database'];
  /**
   * The Shared Cookie Domain, e.g. `.example.com`.
   *
   * Every origin under it is trusted; no other origin is.
   */
  cookieDomain: string;
  /**
   * What the pages show.
   *
   * `name` is the product's, as in "Sign in to {name}". `logo` is an image URL,
   * the favicon too. `accent` is one CSS colour, for the primary button.
   */
  brand: Brand;
  /** Accounts one browser may hold; 5 unless given. */
  maxAccounts?: number | undefined;
  /**
   * The User Admission Policy: `false` refuses the identity.
   *
   * Asked about whoever is about to register, link, or sign in with Google.
   */
  admit?: ((user: Candidate) => Awaitable<boolean>) | undefined;
  /**
   * Connects better-auth's hosted dashboard.
   *
   * Blank leaves it off.
   */
  dashApiKey?: string | undefined;
  /**
   * Turns on the Authorization Server Role.
   *
   * `resources` holds each Resource Server's URL, with the Scopes it
   * understands and the words the Consent Screen and Home Page use for each.
   */
  oauth?: { resources: OAuthResources } | undefined;
  /**
   * The schemes a native app is opened with when its sign-in sheet ends, such
   * as `app.example.notes`: only these get a native sign-in's code.
   *
   * Absent or empty, native sign-in is off.
   */
  nativeSchemes?: ReadonlyArray<string> | undefined;
  /**
   * The origins a Device's own pages run at, such as `capacitor://localhost`
   * for a native app that serves its pages itself.
   *
   * The endpoints a Device calls answer them through CORS, without
   * credentials: the Device sends its Sign-in token as a bearer.
   */
  deviceOrigins?: ReadonlyArray<string> | undefined;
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
  scopes: Readonly<Record<string, string>> | undefined;
  resources: string[];
  nativeSchemes: ReadonlySet<string>;
  deviceOrigins: ReadonlySet<string>;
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

  const maxAccounts = config.maxAccounts ?? DEFAULT_MAX_ACCOUNTS;
  if (!Number.isSafeInteger(maxAccounts) || maxAccounts < 1) {
    fail('maxAccounts must be a positive integer.');
  }

  let scopes: Record<string, string> | undefined;
  const resources = Object.keys(config.oauth?.resources ?? {});
  if (config.oauth) {
    scopes = { ...OPENID_SCOPES };
    for (const resource of resources) {
      parseUrl(resource, `oauth.resources key`);
      for (const [name, description] of Object.entries(
        config.oauth.resources[resource]!,
      )) {
        if (!/^[\x21\x23-\x5b\x5d-\x7e]+$/.test(name)) {
          fail(`"${name}" is not a valid scope name.`);
        }
        if (scopes[name] !== undefined && scopes[name] !== description) {
          fail(`scope "${name}" has two different descriptions.`);
        }
        scopes[name] = description;
      }
    }
  }

  const nativeSchemes = new Set(
    (config.nativeSchemes ?? []).map((scheme) => {
      const name = scheme.toLowerCase();
      if (
        !/^[a-z][a-z0-9+.-]*$/.test(name) ||
        ['http', 'https', 'javascript', 'data', 'file', 'blob'].includes(name)
      ) {
        fail(`"${scheme}" is not a native app scheme.`);
      }
      return name;
    }),
  );

  const deviceOrigins = new Set(
    (config.deviceOrigins ?? []).map((origin) => {
      if (!/^[a-z][a-z0-9+.-]*:\/\/[a-z0-9.-]+(?::\d{1,5})?$/.test(origin)) {
        fail(`"${origin}" is not an origin such as "capacitor://localhost".`);
      }
      return origin;
    }),
  );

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
    scopes,
    resources,
    nativeSchemes,
    deviceOrigins,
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
