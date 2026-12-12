// Native sign-in (ADR 0025): a native app's web view is a Browser, but
// Google refuses to sign in inside it, so the person signs in in the
// system's sign-in sheet, whose cookies are not the web view's. The sheet
// ends on a one-time code for the app's own scheme, bound to a PKCE
// challenge (RFC 7636, S256) the page made; only the page holding the
// verifier can redeem it, and redeeming gives the web view a Sign-in of its
// own in its cookie, beside its other Accounts. No token reaches the page.
//
//   GET  /native/start   ?challenge&scheme[&provider=google]  in the sheet
//   GET  /native/finish  ?state                               after sign-in
//   POST /native/redeem  { code, verifier }                   from the page
//
// The sheet always signs someone in afresh: a code is minted only for a
// Sign-in made after its own start, so an app that claims the scheme
// cannot open the sheet and silently take whoever is signed in there.
import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthEndpoint, isAPIError } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { AUTH_API_PATH, AUTH_PAGES } from '../../../contract/index.js';
import type { Resolved } from '../config.js';

/** How long a started sign-in may take in the sheet. */
const START_SECONDS = 10 * 60;
/** How long the code lives between the sheet and the page. */
const CODE_SECONDS = 3 * 60;

const STARTED = 'native-sign-in-start:';
const CODE = 'native-sign-in-code:';

/** An S256 challenge: base64url of a SHA-256, unpadded. */
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
/** RFC 7636: 43 to 128 unreserved characters. */
const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;
/** How a Device names itself, `app/version (platform)`, as the Home Page
 * shows it. */
const DEVICE_NAME = /^[^\s/()]{1,64}\/[^\s()]{1,64}(?: \([^()]{1,64}\))?$/;

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

/** base64url(SHA-256(value)): a verifier's challenge, and how a code is
 * stored, so the table never holds one that works. */
export const s256 = async (value: string) =>
  base64url(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)),
    ),
  );

const after = (seconds: number) => new Date(Date.now() + seconds * 1000);

interface Started {
  challenge: string;
  scheme: string;
  /** When the sheet opened: the Sign-in must be newer. */
  at: number;
}

interface Minted {
  userId: string;
  challenge: string;
}

interface Verification {
  value: string;
  expiresAt: Date | string;
}

interface InternalAdapter {
  createVerificationValue: (data: {
    identifier: string;
    value: string;
    expiresAt: Date;
  }) => Promise<unknown>;
  consumeVerificationValue: (
    identifier: string,
  ) => Promise<Verification | null>;
}

/** Takes a verification value once; undefined when it is gone or old. */
const take = async <T>(adapter: InternalAdapter, identifier: string) => {
  const found = await adapter.consumeVerificationValue(identifier);
  if (!found || new Date(found.expiresAt) < new Date()) return undefined;
  try {
    return JSON.parse(found.value) as T;
  } catch {
    return undefined;
  }
};

const INVALID_CODE = {
  code: 'invalid_code',
  message: 'That sign-in code is not valid. Sign in again.',
};

/** The one endpoint that needs better-auth's own context: redeeming a
 * code makes a new Sign-in and sets it as a sign-in does, so the
 * multi-session plugin adds it beside this browser's other Accounts. Only
 * callable on the server; `/native/redeem` reaches it through the worker. */
export const nativeSignInPlugin = (): BetterAuthPlugin => ({
  id: 'native-sign-in',
  endpoints: {
    redeemNativeCode: createAuthEndpoint(
      '/native/redeem',
      { method: 'POST', metadata: { SERVER_ONLY: true } },
      async (ctx) => {
        const { code, verifier, as, name } = (ctx.body ?? {}) as Record<
          string,
          unknown
        >;
        if (typeof code !== 'string' || typeof verifier !== 'string') {
          throw new APIError('BAD_REQUEST', INVALID_CODE);
        }
        const { internalAdapter } = ctx.context;
        const minted = await take<Minted>(
          internalAdapter,
          `${CODE}${await s256(code)}`,
        );
        if (
          !minted ||
          !VERIFIER.test(verifier) ||
          (await s256(verifier)) !== minted.challenge
        ) {
          throw new APIError('BAD_REQUEST', INVALID_CODE);
        }
        const user = await internalAdapter.findUserById(minted.userId);
        if (!user) throw new APIError('BAD_REQUEST', INVALID_CODE);
        // A Device: a Sign-in of its own, handed back as a token, no cookie.
        if (as === 'device') {
          const session = await internalAdapter.createSession(
            user.id,
            false,
            typeof name === 'string' && DEVICE_NAME.test(name)
              ? { userAgent: name }
              : {},
          );
          return ctx.json({ token: session.token });
        }
        // A Sign-in of its own: signing out here leaves the sheet's.
        const session = await internalAdapter.createSession(user.id);
        await setSessionCookie(ctx, { session, user });
        return ctx.json({ active: user.id });
      },
    ),
  },
});

/** The slice of better-auth these routes call, typed by hand as
 * browser-api's is. */
export interface NativeAuthApi {
  api: {
    getSession: (input: {
      headers: Headers;
      query?: { disableCookieCache?: boolean };
    }) => Promise<{
      session: { createdAt: Date | string };
      user: { id: string };
    } | null>;
    signInSocial: (input: {
      headers: Headers;
      body: {
        provider: 'google';
        callbackURL: string;
        errorCallbackURL: string;
      };
      returnHeaders: true;
    }) => Promise<{ headers: Headers; response: { url?: string } }>;
    redeemNativeCode: (input: {
      headers: Headers;
      body: {
        code: string;
        verifier: string;
        as?: 'device' | undefined;
        name?: string | undefined;
      };
      returnHeaders: true;
    }) => Promise<{
      headers: Headers;
      response: { active: string } | { token: string };
    }>;
  };
  $context: Promise<{ internalAdapter: InternalAdapter }>;
}

const withoutCookies = (headers: Headers) => {
  const without = new Headers(headers);
  without.delete('cookie');
  return without;
};

const redirect = (to: string, cookies: string[] = []) => {
  const headers = new Headers({ location: to, 'cache-control': 'no-store' });
  for (const cookie of cookies) headers.append('set-cookie', cookie);
  return new Response(null, { status: 302, headers });
};

const json = (body: unknown, status = 200, cookies: string[] = []) => {
  const headers = new Headers({
    'content-type': 'application/json',
    'cache-control': 'no-store',
  });
  for (const cookie of cookies) headers.append('set-cookie', cookie);
  return new Response(JSON.stringify(body), { status, headers });
};

/** The Auth Worker's routes for native sign-in, on when `nativeSchemes`
 * lists at least one scheme. */
export const nativeSignIn = (auth: NativeAuthApi, resolved: Resolved) => {
  const { origin, nativeSchemes } = resolved;
  /** The Error Page, saying why: the sheet is never sent to a scheme the
   * deployment does not list. */
  const refuse = (error: string, description: string) => {
    const to = new URL(AUTH_PAGES.error, origin);
    to.searchParams.set('error', error);
    to.searchParams.set('error_description', description);
    return redirect(to.href);
  };

  const start = async (request: Request) => {
    const query = new URL(request.url).searchParams;
    const scheme = query.get('scheme')?.toLowerCase() ?? '';
    const challenge = query.get('challenge') ?? '';
    const provider = query.get('provider');
    if (!nativeSchemes.has(scheme)) {
      return refuse('native_app_not_allowed', 'This app may not sign in here');
    }
    if (!CHALLENGE.test(challenge) || (provider && provider !== 'google')) {
      return refuse('invalid_request', 'The app asked to sign in wrongly');
    }
    const state = random();
    const { internalAdapter } = await auth.$context;
    await internalAdapter.createVerificationValue({
      identifier: `${STARTED}${state}`,
      value: JSON.stringify({
        challenge,
        scheme,
        at: Date.now(),
      } satisfies Started),
      expiresAt: after(START_SECONDS),
    });
    const finish = `${AUTH_API_PATH}/native/finish?state=${state}`;
    const login = new URL(AUTH_PAGES.login, origin);
    login.searchParams.set('return_to', finish);
    login.searchParams.set('add_account', '1');
    if (provider !== 'google') return redirect(login.href);
    // As the Login Screen's button does; a failure lands on it.
    const { headers, response } = await auth.api.signInSocial({
      headers: request.headers,
      body: {
        provider: 'google',
        callbackURL: `${origin}${finish}`,
        errorCallbackURL: login.href,
      },
      returnHeaders: true,
    });
    return response.url
      ? redirect(response.url, headers.getSetCookie())
      : refuse('no_redirect', "Google didn't answer");
  };

  const finish = async (request: Request) => {
    const state = new URL(request.url).searchParams.get('state') ?? '';
    const { internalAdapter } = await auth.$context;
    const started = await take<Started>(internalAdapter, `${STARTED}${state}`);
    if (!started) {
      return refuse('please_restart_the_process', 'Sign-in took too long');
    }
    const signedIn = await auth.api.getSession({
      headers: request.headers,
      query: { disableCookieCache: true },
    });
    if (
      !signedIn ||
      new Date(signedIn.session.createdAt).getTime() < started.at
    ) {
      return refuse('not_signed_in', 'Nobody signed in');
    }
    const code = random();
    await internalAdapter.createVerificationValue({
      identifier: `${CODE}${await s256(code)}`,
      value: JSON.stringify({
        userId: signedIn.user.id,
        challenge: started.challenge,
      } satisfies Minted),
      expiresAt: after(CODE_SECONDS),
    });
    return redirect(`${started.scheme}://signed-in?code=${code}`);
  };

  const redeem = async (request: Request) => {
    const body = (await request.json().catch(() => null)) as {
      code?: unknown;
      verifier?: unknown;
      as?: unknown;
      name?: unknown;
    } | null;
    const asDevice = body?.as === 'device';
    if (!asDevice && !resolved.isTrustedOrigin(request.headers.get('origin'))) {
      return json({ error: 'forbidden', message: 'Untrusted origin.' }, 403);
    }
    try {
      const { headers, response } = await auth.api.redeemNativeCode({
        headers: asDevice ? withoutCookies(request.headers) : request.headers,
        body: {
          code: String(body?.code ?? ''),
          verifier: String(body?.verifier ?? ''),
          ...(asDevice
            ? {
                as: 'device' as const,
                name: typeof body?.name === 'string' ? body.name : undefined,
              }
            : {}),
        },
        returnHeaders: true,
      });
      return json(response, 200, asDevice ? [] : headers.getSetCookie());
    } catch (error) {
      if (!isAPIError(error)) throw error;
      return json(
        { error: INVALID_CODE.code, message: INVALID_CODE.message },
        error.statusCode,
      );
    }
  };

  const routes: Record<string, [string, (r: Request) => Promise<Response>]> = {
    '/native/start': ['GET', start],
    '/native/finish': ['GET', finish],
    '/native/redeem': ['POST', redeem],
  };

  /** Answers one of these routes, or undefined for any other path.
   * `apiPath` is the path below `/api/auth`. */
  const handle = async (request: Request, apiPath: string) => {
    const route = routes[apiPath];
    if (!route) return undefined;
    const [method, endpoint] = route;
    return request.method === method
      ? endpoint(request)
      : json({ error: 'method_not_allowed', message: 'Not allowed.' }, 405);
  };

  return { handle };
};
