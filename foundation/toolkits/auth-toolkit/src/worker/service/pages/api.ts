import {
  ADD_ACCOUNT,
  RETURN_TO,
  signedOAuthQuery,
  returnDestination,
  sameOriginPath,
} from '../../../shared/index.js';
import type { PagesContext, Theme } from './serve.js';

interface Failure {
  readonly status: number;
  readonly code: string;
  readonly message: string;
}

const UNANSWERED: Failure = {
  status: 500,
  code: 'failed',
  message: "The server couldn't answer. Try again in a moment.",
};

const failureOf = (cause: unknown): Failure => {
  const { status, code, message } = (cause ?? {}) as Partial<Failure>;
  if (typeof code === 'string' && typeof message === 'string')
    return { status: typeof status === 'number' ? status : 500, code, message };
  console.error('authWorker: a page could not be read.', cause);
  return UNANSWERED;
};

const tried = async <A>(read: () => Promise<A>) => {
  try {
    return { ok: true as const, value: await read() };
  } catch (cause) {
    return { ok: false as const, failure: failureOf(cause) };
  }
};

const HEADERS = {
  'content-type': 'application/json',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: HEADERS });

const ready = (data: unknown) => json({ _tag: 'Ready', data });
const redirect = (to: string) => json({ _tag: 'Redirect', to });
const refused = (status: number, error: string, message: string) =>
  json({ error, message }, status);

const themeOf = (request: Request): Theme | null =>
  (/(?:^|;\s*)theme=(light|dark)(?:;|$)/.exec(
    request.headers.get('cookie') ?? '',
  )?.[1] as Theme | undefined) ?? null;

const fromElsewhere = (request: Request) => {
  const site = request.headers.get('sec-fetch-site');
  return site !== null && site !== 'same-origin' && site !== 'none';
};

const LOGIN_FROM_HOME = `/login?${RETURN_TO}=%2F`;

export const pagesApi = (context: PagesContext) => {
  const { reads } = context;
  const trust = { cookieDomain: context.cookieDomain, origin: context.origin };

  const visit = async (request: Request) => {
    const { active, accounts } = await reads.accounts(request);
    return {
      brand: {
        name: context.brand.name,
        logo: context.brand.logo ?? null,
        accent: context.brand.accent ?? null,
      },
      maxAccounts: context.maxAccounts,
      cookieDomain: context.cookieDomain,
      origin: context.origin,
      scopes: context.oauth ? { ...context.oauth.scopes } : null,
      theme: themeOf(request),
      accounts: { active, list: [...accounts] },
    };
  };

  const continuing = async (query: URLSearchParams) => {
    const oauth = signedOAuthQuery(query.toString());
    if (oauth) {
      const found = await tried(() => reads.consentRequest(`?${oauth}`));
      return found.ok ? found.value.client.name : null;
    }
    const back = sameOriginPath(query.get(RETURN_TO));
    if (!back?.startsWith('/device')) return null;
    const params = new URL(back, context.origin).searchParams;
    const code = params.get('code') ?? params.get('user_code');
    if (!code) return null;
    const found = await tried(() => reads.deviceRequest(code));
    return found.ok ? found.value.app : null;
  };

  const pages: Record<
    string,
    (request: Request, query: URLSearchParams) => Promise<Response>
  > = {
    '/home': async (request) => {
      const page = await visit(request);
      if (page.accounts.active === null) return redirect(LOGIN_FROM_HOME);
      const [signIns, grants] = await Promise.all([
        reads.signIns(request),
        reads.grants(request),
      ]);
      return ready({ ...page, signIns, grants });
    },
    '/login': async (request, query) => {
      const page = await visit(request);
      const staying =
        query.has('client_id') ||
        query.has(ADD_ACCOUNT) ||
        signedOAuthQuery(query.toString()) !== undefined;
      if (page.accounts.active !== null && !staying) {
        return redirect(
          new URL(returnDestination(query.get(RETURN_TO), trust), page.origin)
            .href,
        );
      }
      return ready({ ...page, continuing: await continuing(query) });
    },
    '/device': async (request, query) => {
      const page = await visit(request);
      const code = (query.get('code') ?? query.get('user_code'))?.trim();
      if (!code) return ready({ ...page, lookup: null });
      const found = await tried(() => reads.deviceRequest(code));
      return ready({
        ...page,
        lookup: found.ok
          ? { _tag: 'Found', ...found.value }
          : {
              _tag: 'Failed',
              code: found.failure.code,
              message: found.failure.message,
            },
      });
    },
    '/consent': async (request, query) => {
      const page = await visit(request);
      const oauth = signedOAuthQuery(query.toString()) ?? '';
      const found = await tried(() => reads.consentRequest(`?${oauth}`));
      return ready({
        ...page,
        request: found.ok
          ? {
              _tag: 'Found',
              client: found.value.client,
              api: found.value.api,
              scopes: found.value.scopes,
              query: oauth,
            }
          : { _tag: 'Invalid', message: found.failure.message },
      });
    },
    '/error': async (request) => ready(await visit(request)),
  };

  return async (request: Request, path: string): Promise<Response> => {
    const page = pages[path];
    if (!page) return refused(404, 'not_found', 'No such page.');
    if (request.method !== 'GET')
      return refused(405, 'method_not_allowed', 'Not allowed.');
    if (fromElsewhere(request))
      return refused(403, 'forbidden', 'Only the pages here may read this.');
    const url = new URL(request.url);
    const answered = await tried(() => page(request, url.searchParams));
    return answered.ok
      ? answered.value
      : refused(
          answered.failure.status,
          answered.failure.code,
          answered.failure.message,
        );
  };
};
