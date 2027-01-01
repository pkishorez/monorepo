import { betterAuth, type Auth, type BetterAuthOptions } from 'better-auth';
import { dash } from '@better-auth/infra';
import { authorizationServerOptions } from './authorization-server/index.js';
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
  NO_THIRD_PARTY_APIS,
  OPENID_SCOPES,
  readThirdPartyApis,
  resolveConfig,
  trustedOriginPatterns,
  type AuthWorkerConfig,
  type Resolved,
  type ThirdPartyApis,
  type SignInConfig,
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
  admit: NonNullable<SignInConfig['admit']>,
): ValidateUserInfo => {
  return async ({ user }) => {
    const email = typeof user.email === 'string' ? user.email : '';
    const name = typeof user.name === 'string' ? user.name : '';
    return (await admit({ email, name })) === true ? undefined : NOT_ADMITTED;
  };
};

const MOST_ROWS = 10_000;

const WELL_KNOWN_PATH = '/.well-known/';
const NEEDS_APIS = [
  WELL_KNOWN_PATH,
  '/oauth2/',
  '/sign-in/',
  '/callback/',
  '/fake/',
];

const isAboutApis = async (request: Request, apiPath: string) =>
  NEEDS_APIS.some((path) => apiPath.startsWith(path)) ||
  (request.method === 'POST' &&
    (await request.clone().text()).includes('oauth_query'));

const withOneCredential = (request: Request) => {
  if (!request.headers.has('authorization') || !request.headers.has('cookie'))
    return request;
  const headers = new Headers(request.headers);
  headers.delete('cookie');
  return new Request(request, { headers });
};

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
      !resolved.apps.origins.has(origin) ||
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
  const { signIn } = config;
  const model = identityOptions({
    google: signIn.google,
    apps: resolved.apps,
    maxAccounts: resolved.maxAccounts,
  });
  const isShared = resolved.thirdPartyApis.length > 0;
  const dashApiKey = config.dashApiKey?.trim();

  const authKnowing = (apis: ThirdPartyApis) => {
    const authorizationServer = isShared
      ? authorizationServerOptions(apis)
      : undefined;
    return betterAuth({
      ...model,
      baseURL: config.url,
      secret: config.secret,
      database: config.database,
      trustedOrigins: trustedOriginPatterns(resolved),
      user: signIn.admit
        ? { validateUserInfo: admission(signIn.admit) }
        : undefined,
      plugins: [
        ...(model.plugins ?? []),
        ...(authorizationServer?.plugins ?? []),
        ...(dashApiKey ? [dash({ apiKey: dashApiKey })] : []),
        ...(resolved.apps.hasNative ? [nativeSignInPlugin()] : []),
      ],
      disabledPaths: authorizationServer?.disabledPaths,
      advanced: {
        database: { defaultFindManyLimit: MOST_ROWS },
        ...(isFakeGoogle(signIn.google)
          ? { cookiePrefix: `fake-auth.${resolved.domain}` }
          : {}),
        crossSubDomainCookies: { enabled: true, domain: resolved.domain },
      },
    }) as Auth<BetterAuthOptions>;
  };

  const auth = authKnowing(NO_THIRD_PARTY_APIS);

  const answerOAuth = async (request: Request) => {
    const { adapter } = await auth.$context;
    const apis = await readThirdPartyApis(
      resolved.thirdPartyApis,
      adapter,
      isFakeGoogle(signIn.google) ? 'local' : 'deployed',
    );
    return authKnowing(apis).handler(request);
  };
  const answer = async (request: Request, apiPath: string) =>
    isShared && (await isAboutApis(request, apiPath))
      ? answerOAuth(request)
      : auth.handler(request);

  const browser = browserApi(auth as unknown as AuthApi, resolved, answerOAuth);
  const native = resolved.apps.hasNative
    ? nativeSignIn(auth as unknown as NativeAuthApi, resolved)
    : undefined;
  const pagesRead = pagesApi({
    brand: config.brand,
    maxAccounts: resolved.maxAccounts,
    cookieDomain: resolved.domain,
    origin: resolved.origin,
    oauth: isShared ? { scopes: OPENID_SCOPES } : undefined,
    reads: browser.reads,
  });

  const serve = pages ? servePages(pages, config.brand) : undefined;

  const handler = async (received: Request) => {
    const request = withOneCredential(received);
    const { pathname } = new URL(request.url);
    const isApiPath =
      pathname === AUTH_API_PATH || pathname.startsWith(`${AUTH_API_PATH}/`);
    const isAuthPath =
      isApiPath || (isShared && pathname.startsWith(WELL_KNOWN_PATH));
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
      (await withoutSessionTokens(await answer(request, apiPath), apiPath));
    const answered = withCorsHeaders(response, cors);
    if (request.headers.has('authorization'))
      answered.headers.delete('set-cookie');
    return answered;
  };

  return { auth, handler };
};

export const authWorker = (config: AuthWorkerConfig): AuthWorker =>
  makeAuthWorker(config);
