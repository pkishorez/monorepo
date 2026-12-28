import { Context, Data, Effect, Layer } from 'effect';
import { PAGES_API_PATH } from '../../../shared/index.ts';
import type { AccountList } from './schemas.ts';

const BASE = '/api/auth';

const PAGE_REQUEST = {
  credentials: 'same-origin',
  cache: 'no-store',
  headers: { accept: 'application/json' },
} as const satisfies RequestInit;

export class ApiError extends Data.TaggedError('ApiError')<{
  readonly status: number;
  readonly code: string;
  readonly message: string;
}> {}

const OFFLINE = new ApiError({
  status: 0,
  code: 'network',
  message: "Couldn't reach the server. Check your connection and try again.",
});

export type PageName = 'home' | 'login' | 'device' | 'consent' | 'error';

export type NoteOn = 'sign-ins' | 'grants';

export interface GoogleSignIn {
  readonly returnTo?: string | undefined;
  readonly errorTo: string;
  readonly loginHint?: string | undefined;
  readonly oauthQuery?: string | undefined;
}

export class Api extends Context.Service<
  Api,
  {
    readonly page: (
      name: PageName,
      query: Readonly<Record<string, string | undefined>> | string,
    ) => Effect.Effect<unknown, ApiError>;
    readonly accounts: Effect.Effect<AccountList, ApiError>;
    readonly switchTo: (
      userId: string,
    ) => Effect.Effect<{ readonly active: string }, ApiError>;
    readonly signOut: (
      userId: string,
    ) => Effect.Effect<{ readonly active: string | null }, ApiError>;
    readonly signOutAll: Effect.Effect<void, ApiError>;
    readonly revokeSignIn: (
      id: string,
      userId: string,
    ) => Effect.Effect<void, ApiError>;
    readonly revokeOtherSignIns: (
      userId: string,
    ) => Effect.Effect<number, ApiError>;
    readonly revokeGrant: (
      id: string,
      userId: string,
    ) => Effect.Effect<void, ApiError>;
    readonly writeNote: (written: {
      readonly on: NoteOn;
      readonly id: string;
      readonly userId: string;
      readonly note: string;
    }) => Effect.Effect<string | null, ApiError>;
    readonly deviceAnswer: (answer: {
      readonly userCode: string;
      readonly userId: string;
      readonly approve: boolean;
      readonly note: string;
    }) => Effect.Effect<'approved' | 'denied', ApiError>;
    readonly consentAnswer: (answer: {
      readonly query: string;
      readonly userId: string;
      readonly accept: boolean;
      readonly scopes: ReadonlyArray<string>;
      readonly note: string;
    }) => Effect.Effect<string, ApiError>;
    readonly google: (sign: GoogleSignIn) => Effect.Effect<string, ApiError>;
    readonly location: Effect.Effect<{
      readonly pathname: string;
      readonly search: string;
      readonly origin: string;
    }>;
    readonly leave: (url: string) => Effect.Effect<void>;
    readonly onShown: (listener: () => void) => () => void;
  }
>()('@kestack/auth-toolkit/pages/Api') {}

const send = (url: string, signal: AbortSignal, init?: { body: unknown }) =>
  fetch(
    url,
    init
      ? {
          ...PAGE_REQUEST,
          method: 'POST',
          signal,
          headers: {
            ...PAGE_REQUEST.headers,
            'content-type': 'application/json',
          },
          body: JSON.stringify(init.body),
        }
      : { ...PAGE_REQUEST, signal },
  );

const request = <A>(url: string, init?: { body: unknown }) =>
  Effect.tryPromise({
    try: async (signal) => {
      const response = await send(url, signal, init);
      const body = (await response.json().catch(() => null)) as
        | (A & { error?: string; message?: string; code?: string })
        | null;
      if (!response.ok) {
        throw new ApiError({
          status: response.status,
          code: body?.error ?? body?.code?.toLowerCase() ?? 'failed',
          message:
            body?.message ??
            `The server answered ${response.status}. Try again in a moment.`,
        });
      }
      return body as A;
    },
    catch: (cause) => (cause instanceof ApiError ? cause : OFFLINE),
  });

const get = <A>(path: string) => request<A>(`${BASE}${path}`);
const post = <A>(path: string, body: unknown = {}) =>
  request<A>(`${BASE}${path}`, { body });

const withQuery = (
  path: string,
  query: Readonly<Record<string, string | undefined>> | string,
) => {
  const params = new URLSearchParams();
  if (typeof query !== 'string')
    for (const [key, value] of Object.entries(query))
      if (value !== undefined) params.set(key, value);
  const search = typeof query === 'string' ? query : params.toString();
  return search ? `${path}?${search}` : path;
};

export const apiLive = Layer.succeed(Api, {
  page: (name, query) =>
    request<unknown>(withQuery(`${PAGES_API_PATH}/${name}`, query)),
  accounts: get<AccountList>('/accounts'),
  switchTo: (userId) => post('/accounts/switch', { userId }),
  signOut: (userId) => post('/accounts/sign-out', { userId }),
  signOutAll: post('/sign-out').pipe(Effect.asVoid),
  revokeSignIn: (id, userId) =>
    post('/sign-ins/revoke', { id, userId }).pipe(Effect.asVoid),
  revokeOtherSignIns: (userId) =>
    post<{ revoked: number }>('/sign-ins/revoke-others', { userId }).pipe(
      Effect.map((body) => body.revoked),
    ),
  revokeGrant: (id, userId) =>
    post('/grants/revoke', { id, userId }).pipe(Effect.asVoid),
  writeNote: ({ on, ...written }) =>
    post<{ note: string | null }>(`/${on}/note`, written).pipe(
      Effect.map((body) => body.note),
    ),
  deviceAnswer: (answer) =>
    post<{ status: 'approved' | 'denied' }>('/device/answer', answer).pipe(
      Effect.map((body) => body.status),
    ),
  consentAnswer: (answer) =>
    post<{ url: string }>('/consent/answer', answer).pipe(
      Effect.map((body) => body.url),
    ),
  google: (sign) =>
    post<{ url?: string }>('/sign-in/social', {
      provider: 'google',
      errorCallbackURL: sign.errorTo,
      ...(sign.returnTo ? { callbackURL: sign.returnTo } : {}),
      ...(sign.loginHint ? { loginHint: sign.loginHint } : {}),
      ...(sign.oauthQuery ? { oauth_query: sign.oauthQuery } : {}),
    }).pipe(
      Effect.flatMap((body) =>
        body.url
          ? Effect.succeed(body.url)
          : Effect.fail(
              new ApiError({
                status: 500,
                code: 'no_redirect',
                message: "Google didn't answer. Try again in a moment.",
              }),
            ),
      ),
    ),
  location: Effect.sync(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
    origin: window.location.origin,
  })),
  leave: (url) => Effect.sync(() => window.location.assign(url)),
  onShown: (listener) => {
    const shown = () => {
      if (document.visibilityState === 'visible') listener();
    };
    document.addEventListener('visibilitychange', shown);
    return () => document.removeEventListener('visibilitychange', shown);
  },
});
