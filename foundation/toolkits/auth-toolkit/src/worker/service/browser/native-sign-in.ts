import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthEndpoint, isAPIError } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { AUTH_API_PATH, AUTH_PAGES } from '../../../shared/index.js';
import type { Resolved } from '../shared/index.js';

const START_LIFETIME_SECONDS = 10 * 60;
const CODE_LIFETIME_SECONDS = 3 * 60;

const STARTED = 'native-sign-in-start:';
const CODE = 'native-sign-in-code:';

const S256_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;
const DEVICE_NAME = /^[^\s/()]{1,64}\/[^\s()]{1,64}(?: \([^()]{1,64}\))?$/;
const PKCE_VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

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

const takeOnce = async <T>(adapter: InternalAdapter, identifier: string) => {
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
        const minted = await takeOnce<Minted>(
          internalAdapter,
          `${CODE}${await s256(code)}`,
        );
        if (
          !minted ||
          !PKCE_VERIFIER.test(verifier) ||
          (await s256(verifier)) !== minted.challenge
        ) {
          throw new APIError('BAD_REQUEST', INVALID_CODE);
        }
        const user = await internalAdapter.findUserById(minted.userId);
        if (!user) throw new APIError('BAD_REQUEST', INVALID_CODE);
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
        const session = await internalAdapter.createSession(user.id);
        await setSessionCookie(ctx, { session, user });
        return ctx.json({ active: user.id });
      },
    ),
  },
});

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

export const nativeSignIn = (auth: NativeAuthApi, resolved: Resolved) => {
  const { origin, nativeSchemes } = resolved;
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
    if (
      !S256_CHALLENGE.test(challenge) ||
      (provider && provider !== 'google')
    ) {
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
      expiresAt: after(START_LIFETIME_SECONDS),
    });
    const finish = `${AUTH_API_PATH}/native/finish?state=${state}`;
    const login = new URL(AUTH_PAGES.login, origin);
    login.searchParams.set('return_to', finish);
    login.searchParams.set('add_account', '1');
    if (provider !== 'google') return redirect(login.href);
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
    const started = await takeOnce<Started>(
      internalAdapter,
      `${STARTED}${state}`,
    );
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
      expiresAt: after(CODE_LIFETIME_SECONDS),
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
