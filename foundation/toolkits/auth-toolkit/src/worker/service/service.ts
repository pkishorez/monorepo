import { betterAuth, type Auth, type BetterAuthOptions } from 'better-auth';
import { dash } from '@better-auth/infra';
import {
  authorizationServerOptions,
  normalizeClientRegistration,
} from './authorization-server/index.js';
import { identityOptions } from './identity/index.js';
import {
  browserApi,
  nativeSignIn,
  nativeSignInPlugin,
  refuseCaller,
  withoutSessionTokens,
  type AuthApi,
  type NativeAuthApi,
} from './browser/index.js';
import {
  isFakeGoogle,
  resolveConfig,
  trustedOriginPatterns,
  type AuthWorkerConfig,
  type Resolved,
} from './shared/index.js';
import { AUTH_API_PATH, PAGES_API_PATH } from '../../shared/index.js';
import { pagesApi } from './pages/api.js';
import { servePages, type PagesApp } from './pages/serve.js';
import { d1 } from './database/index.js';

export { d1 };

export interface AuthWorker {
  /** The better-auth instance, for server-side calls. */
  auth: Auth<BetterAuthOptions>;
  /** Serves `/api/auth/*`, the Pages API, and with built pages the App Shell and its assets. */
  handler: (request: Request) => Promise<Response>;
}

type ValidateUserInfo = NonNullable<
  NonNullable<BetterAuthOptions['user']>['validateUserInfo']
>;

const NOT_ADMITTED = {
  error: 'not_admitted',
  errorDescription: 'This account cannot sign in here.',
};

const admission = (
  admit: NonNullable<AuthWorkerConfig['admit']>,
): ValidateUserInfo => {
  return async ({ user }) => {
    const email = typeof user.email === 'string' ? user.email : '';
    const name = typeof user.name === 'string' ? user.name : '';
    return (await admit({ email, name })) === true ? undefined : NOT_ADMITTED;
  };
};

const REGISTRATION_PATH = '/oauth2/register';
const WELL_KNOWN_PATH = '/.well-known/';
const CORS_METHODS = 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS';

const DEVICE_PATHS = new Set(['/get-session', '/sign-out', '/native/redeem']);
const DEVICE_METHODS = 'GET, POST, OPTIONS';
const DEVICE_HEADERS = 'authorization, content-type, expect-user';

const corsHeaders = (
  request: Request,
  resolved: Resolved,
  apiPath: string | undefined,
) => {
  const headers = new Headers({ Vary: 'Origin' });
  const origin = request.headers.get('Origin');
  if (!resolved.isTrustedOrigin(origin)) {
    if (
      origin === null ||
      !resolved.deviceOrigins.has(origin) ||
      apiPath === undefined ||
      !DEVICE_PATHS.has(apiPath)
    ) {
      return { allowed: false, headers };
    }
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', DEVICE_METHODS);
    headers.set('Access-Control-Allow-Headers', DEVICE_HEADERS);
    headers.set('Access-Control-Max-Age', '600');
    return { allowed: true, headers };
  }

  headers.set('Access-Control-Allow-Credentials', 'true');
  headers.set('Access-Control-Allow-Methods', CORS_METHODS);
  headers.set('Access-Control-Allow-Origin', origin!);
  const requested = request.headers.get('Access-Control-Request-Headers');
  if (requested) {
    headers.set('Access-Control-Allow-Headers', requested);
    headers.append('Vary', 'Access-Control-Request-Headers');
  }
  return { allowed: true, headers };
};

const withCorsHeaders = (response: Response, cors: Headers) => {
  const headers = new Headers(response.headers);
  cors.forEach((value, key) => {
    if (key === 'vary' && headers.has(key)) headers.append(key, value);
    else headers.set(key, value);
  });
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

/** The Auth Worker with a pages app; the built `worker` door supplies it. */
export const makeAuthWorker = (
  config: AuthWorkerConfig,
  pages?: PagesApp,
): AuthWorker => {
  const resolved = resolveConfig(config);
  const model = identityOptions({
    google: config.google,
    maxAccounts: resolved.maxAccounts,
  });
  const authorizationServer = resolved.scopes
    ? authorizationServerOptions({
        resources: resolved.resources,
        scopes: Object.keys(resolved.scopes),
      })
    : undefined;
  const dashApiKey = config.dashApiKey?.trim();

  const auth = betterAuth({
    ...model,
    baseURL: config.url,
    secret: config.secret,
    database: config.database,
    trustedOrigins: trustedOriginPatterns(resolved),
    user: config.admit
      ? { validateUserInfo: admission(config.admit) }
      : undefined,
    plugins: [
      ...(model.plugins ?? []),
      ...(authorizationServer?.plugins ?? []),
      ...(dashApiKey ? [dash({ apiKey: dashApiKey })] : []),
      ...(resolved.nativeSchemes.size > 0 ? [nativeSignInPlugin()] : []),
    ],
    disabledPaths: authorizationServer?.disabledPaths,
    advanced: {
      ...(isFakeGoogle(config.google)
        ? { cookiePrefix: `fake-auth.${resolved.domain}` }
        : {}),
      crossSubDomainCookies: { enabled: true, domain: resolved.domain },
    },
  }) as Auth<BetterAuthOptions>;

  const browser = browserApi(auth as unknown as AuthApi, resolved);
  const native =
    resolved.nativeSchemes.size > 0
      ? nativeSignIn(auth as unknown as NativeAuthApi, resolved)
      : undefined;
  const pagesRead = pagesApi({
    brand: config.brand,
    maxAccounts: resolved.maxAccounts,
    cookieDomain: resolved.domain,
    origin: resolved.origin,
    oauth: resolved.scopes ? { scopes: resolved.scopes } : undefined,
    reads: browser.reads,
  });

  const serve = pages ? servePages(pages, config.brand) : undefined;

  const handler = async (request: Request) => {
    const { pathname } = new URL(request.url);
    const isApiPath =
      pathname === AUTH_API_PATH || pathname.startsWith(`${AUTH_API_PATH}/`);
    const isAuthPath =
      isApiPath ||
      (authorizationServer !== undefined &&
        pathname.startsWith(WELL_KNOWN_PATH));
    if (!isAuthPath) {
      if (pathname.startsWith(`${PAGES_API_PATH}/`)) {
        return pagesRead(request, pathname.slice(PAGES_API_PATH.length));
      }
      return serve
        ? serve(request)
        : new Response('Not found', { status: 404 });
    }

    const apiPath = isApiPath ? pathname.slice(AUTH_API_PATH.length) : pathname;
    const { allowed, headers: cors } = corsHeaders(
      request,
      resolved,
      isApiPath ? apiPath : undefined,
    );
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: allowed ? 204 : 403, headers: cors });
    }

    const refusal = isApiPath
      ? refuseCaller(request, apiPath, resolved.origin)
      : undefined;
    if (refusal) return withCorsHeaders(refusal, cors);
    const own = isApiPath
      ? ((await browser.handle(request, apiPath)) ??
        (await native?.handle(request, apiPath)))
      : undefined;
    const response =
      own ??
      (await withoutSessionTokens(
        await auth.handler(
          apiPath === REGISTRATION_PATH
            ? await normalizeClientRegistration(request)
            : request,
        ),
        apiPath,
      ));
    return withCorsHeaders(response, cors);
  };

  return { auth, handler };
};

export const authWorker = (config: AuthWorkerConfig): AuthWorker =>
  makeAuthWorker(config);
