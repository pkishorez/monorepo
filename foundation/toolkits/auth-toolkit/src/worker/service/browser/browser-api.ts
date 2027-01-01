import { isAPIError } from 'better-auth/api';
import { makeSignature } from 'better-auth/crypto';
import { AUTH_API_PATH } from '../../../shared/index.js';
import {
  codeHash,
  keptThirdPartyApis,
  NOTE_LENGTH,
  notesIn,
  OPENID_SCOPES,
  type KnownApp,
  type Resolved,
} from '../shared/index.js';
import {
  describeScopes,
  holdsConnection,
  listGrants,
  readClient,
  removeGrant,
  type ClientView,
  type GrantView,
  type GrantsTable,
  type ScopeView,
} from './grants.js';
import { signInName, type SignInKind } from './sign-in-name.js';

export interface AccountView {
  id: string;
  email: string;
  name: string;
  image: string | null;
}

export interface AppView {
  id: string;
  name: string;
  kind: KnownApp['kind'];
}

export interface SignInView {
  id: string;
  name: string;
  kind: SignInKind;
  app: AppView | null;
  note: string | null;
  current: boolean;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

export interface AccountListView {
  active: string | null;
  accounts: AccountView[];
}

export interface DeviceRequestView {
  userCode: string;
  status: string;
  app: string | null;
}

export interface AskedScopeView extends ScopeView {
  optional: boolean;
}

export interface ConsentRequestView {
  client: ClientView;
  api: string | null;
  scopes: AskedScopeView[];
}

export interface BrowserReads {
  accounts: (request: Request) => Promise<AccountListView>;
  signIns: (request: Request) => Promise<SignInView[]>;
  grants: (request: Request) => Promise<GrantView[]>;
  deviceRequest: (userCode: string) => Promise<DeviceRequestView>;
  consentRequest: (search: string) => Promise<ConsentRequestView>;
}

interface SessionRecord {
  id: string;
  token: string;
  userId: string;
  userAgent?: string | null;
  app?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  expiresAt: Date | string;
}

interface UserRecord {
  id: string;
  email: string;
  name: string;
  image?: string | null;
}

interface SessionWithUser {
  session: SessionRecord;
  user: UserRecord;
}

interface DeviceCodeRecord {
  id: string;
  deviceCode: string;
  userCode: string;
  userId?: string | null;
  clientId?: string | null;
  status: string;
  expiresAt: Date;
}

type Where = Array<{ field: string; value: unknown; operator?: 'eq' }>;

type Adapter = {
  incrementOne: (input: {
    model: string;
    where: Array<{ field: string; value: string }>;
    increment: Record<string, number>;
    set: Record<string, unknown>;
  }) => Promise<unknown>;
} & GrantsTable &
  Parameters<typeof notesIn>[0] & {
    update: (input: {
      model: string;
      where: Where;
      update: Record<string, unknown>;
    }) => Promise<unknown>;
  };

interface WithHeaders<T> {
  headers: Headers;
  response: T;
}

export interface AuthApi {
  api: {
    getSession: (input: {
      headers: Headers;
      query?: { disableCookieCache?: boolean };
    }) => Promise<SessionWithUser | null>;
    listDeviceSessions: (input: {
      headers: Headers;
    }) => Promise<SessionWithUser[]>;
    setActiveSession: (input: {
      headers: Headers;
      body: { sessionToken: string };
      returnHeaders: true;
    }) => Promise<WithHeaders<unknown>>;
    revokeDeviceSession: (input: {
      headers: Headers;
      body: { sessionToken: string };
      returnHeaders: true;
    }) => Promise<WithHeaders<unknown>>;
    deviceVerify: (input: {
      headers: Headers;
      query: { user_code: string };
    }) => Promise<unknown>;
    oauth2Consent?: unknown;
  };
  $context: Promise<{
    adapter: Adapter;
    internalAdapter: {
      listSessions: (userId: string) => Promise<SessionRecord[]>;
      deleteSession: (token: string) => Promise<unknown>;
    };
  }>;
}

class Failure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const json = (body: unknown, status = 200, cookies: string[] = []) => {
  const headers = new Headers({
    'content-type': 'application/json',
    'cache-control': 'no-store',
  });
  for (const cookie of cookies) headers.append('set-cookie', cookie);
  return new Response(JSON.stringify(body), { status, headers });
};

const claimed = () =>
  new Failure(
    403,
    'claimed',
    'Another account is already approving that code.',
  );

const alreadyAnswered = () =>
  new Failure(400, 'already_answered', 'That code was already answered.');

const iso = (value: Date | string) => new Date(value).toISOString();

const bearer = (token: string) =>
  new Headers({ authorization: `Bearer ${token}` });

const accountView = (user: UserRecord): AccountView => ({
  id: user.id,
  email: user.email,
  name: user.name,
  image: user.image ?? null,
});

const readBody = async (request: Request) => {
  if (!request.headers.get('content-type')?.includes('application/json')) {
    throw new Failure(415, 'invalid_request', 'Send a JSON body.');
  }
  try {
    const body: unknown = await request.json();
    if (body !== null && typeof body === 'object') {
      return body as Record<string, unknown>;
    }
  } catch {}
  throw new Failure(400, 'invalid_request', 'Send a JSON object.');
};

const text = (body: Record<string, unknown>, key: string) => {
  const value = body[key];
  if (typeof value !== 'string' || !value) {
    throw new Failure(400, 'invalid_request', `"${key}" is required.`);
  }
  return value;
};

const noteIn = (body: Record<string, unknown>) => {
  const { note } = body;
  if (note === undefined || note === null) return '';
  const words =
    typeof note === 'string' ? note.replace(/\s+/g, ' ').trim() : undefined;
  if (words === undefined || words.length > NOTE_LENGTH) {
    throw new Failure(
      400,
      'invalid_request',
      `A note is text of up to ${NOTE_LENGTH} characters.`,
    );
  }
  return words;
};

const chosenIn = (body: Record<string, unknown>) => {
  const { scopes } = body;
  if (scopes === undefined) return undefined;
  if (
    !Array.isArray(scopes) ||
    !scopes.every((scope) => typeof scope === 'string')
  ) {
    throw new Failure(400, 'invalid_request', '"scopes" must be a list.');
  }
  return new Set<string>(scopes);
};

const flag = (body: Record<string, unknown>, key: string) => {
  const value = body[key];
  if (typeof value !== 'boolean') {
    throw new Failure(
      400,
      'invalid_request',
      `"${key}" must be true or false.`,
    );
  }
  return value;
};

const userCodeCandidates = (userCode: string) => {
  const normalized = userCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return normalized === userCode ? [userCode] : [userCode, normalized];
};

const signedOAuthQuery = (search: string) => {
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  const names = new Set(params.getAll('ba_param'));
  const signed = new URLSearchParams();
  for (const [key, value] of params) {
    if (key === 'sig' || key === 'ba_param' || names.has(key)) {
      signed.append(key, value);
    }
  }
  return signed;
};

const verifySignedQuery = async (signed: URLSearchParams, secret: string) => {
  const sigs = signed.getAll('sig');
  const exp = Number(signed.get('exp'));
  const rest = new URLSearchParams(signed);
  rest.delete('sig');
  const canonical = new URLSearchParams(
    [...rest.entries()].sort(([a, x], [b, y]) =>
      a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0,
    ),
  );
  return (
    sigs.length === 1 &&
    sigs[0] === (await makeSignature(canonical.toString(), secret)) &&
    Number.isFinite(exp) &&
    exp * 1000 >= Date.now()
  );
};

export const browserApi = (
  auth: AuthApi,
  resolved: Resolved,
  answerOAuth: (request: Request) => Promise<Response>,
) => {
  const isShared = resolved.thirdPartyApis.length > 0;
  const appView = (id: string | null | undefined): AppView | null => {
    const app = resolved.apps.named(id);
    return id && app ? { id, name: app.name, kind: app.kind } : null;
  };

  const browserAccounts = (request: Request) =>
    request.headers.get('cookie')
      ? auth.api.listDeviceSessions({ headers: request.headers })
      : Promise.resolve([]);

  const activeSession = (request: Request) =>
    request.headers.get('cookie')
      ? auth.api.getSession({ headers: request.headers })
      : Promise.resolve(null);

  const requireActive = async (request: Request) => {
    const active = await activeSession(request);
    if (!active) {
      throw new Failure(401, 'signed_out', 'No Account is signed in here.');
    }
    return active;
  };

  const requireShown = async (request: Request, userId: string) => {
    const active = await requireActive(request);
    if (active.user.id !== userId) {
      throw new Failure(
        409,
        'account_changed',
        'The account signed in here changed. Look again before you act.',
      );
    }
    return active;
  };

  const accountOf = async (request: Request, userId: string) => {
    const accounts = await browserAccounts(request);
    const account = accounts.find((entry) => entry.user.id === userId);
    if (!account) {
      throw new Failure(
        403,
        'account_not_signed_in',
        'That account is not signed in on this browser.',
      );
    }
    return { account, accounts };
  };

  const signOutAccount = async (request: Request, userId: string) => {
    const { account, accounts } = await accountOf(request, userId);
    const active = await activeSession(request);
    if (!active) {
      const { internalAdapter } = await auth.$context;
      await internalAdapter.deleteSession(account.session.token);
      return json({ active: null });
    }
    const revoked = await auth.api.revokeDeviceSession({
      headers: request.headers,
      body: { sessionToken: account.session.token },
      returnHeaders: true,
    });
    const cookies = revoked.headers.getSetCookie();
    if (active.user.id !== userId) {
      return json({ active: active.user.id }, 200, cookies);
    }
    const next = accounts.find((entry) => entry.user.id !== userId);
    if (!next) return json({ active: null }, 200, cookies);
    const switched = await auth.api.setActiveSession({
      headers: request.headers,
      body: { sessionToken: next.session.token },
      returnHeaders: true,
    });
    return json({ active: next.user.id }, 200, [
      ...cookies,
      ...switched.headers.getSetCookie(),
    ]);
  };

  const findDeviceCode = async (userCode: string) => {
    const { adapter } = await auth.$context;
    for (const candidate of userCodeCandidates(userCode)) {
      const record = await adapter.findOne<DeviceCodeRecord>({
        model: 'deviceCode',
        where: [{ field: 'userCode', value: candidate }],
      });
      if (record?.userCode === candidate) return record;
    }
    return null;
  };

  const pendingDeviceCode = async (userCode: string) => {
    const record = await findDeviceCode(userCode);
    if (!record) {
      throw new Failure(400, 'invalid_code', 'That code is not valid.');
    }
    if (new Date(record.expiresAt) < new Date()) {
      throw new Failure(400, 'expired_code', 'That code has expired.');
    }
    return record;
  };

  const reads: BrowserReads = {
    accounts: async (request) => {
      const [accounts, active] = await Promise.all([
        browserAccounts(request),
        activeSession(request),
      ]);
      const activeId = active?.user.id ?? null;
      return {
        active: accounts.some((entry) => entry.user.id === activeId)
          ? activeId
          : null,
        accounts: accounts.map((entry) => accountView(entry.user)),
      };
    },
    signIns: async (request) => {
      const active = await requireActive(request);
      const { adapter, internalAdapter } = await auth.$context;
      const now = new Date();
      const [listed, notes] = await Promise.all([
        internalAdapter.listSessions(active.user.id),
        notesIn(adapter).readAll(active.user.id),
      ]);
      return listed
        .filter((session) => new Date(session.expiresAt) > now)
        .map((session): SignInView => {
          const { name, kind } = signInName(session.userAgent);
          return {
            id: session.id,
            name,
            kind,
            app: appView(session.app),
            note: notes.get(session.id) ?? null,
            current: session.id === active.session.id,
            createdAt: iso(session.createdAt),
            lastActiveAt: iso(session.updatedAt),
            expiresAt: iso(session.expiresAt),
          };
        })
        .sort(
          (a, b) =>
            Number(b.current) - Number(a.current) ||
            b.lastActiveAt.localeCompare(a.lastActiveAt),
        );
    },
    grants: async (request) => {
      const { user } = await requireActive(request);
      if (!isShared) return [];
      const { adapter } = await auth.$context;
      return listGrants(
        adapter,
        await notesIn(adapter).readAll(user.id),
        user.id,
      );
    },
    deviceRequest: async (userCode) => {
      const record = await pendingDeviceCode(userCode);
      return {
        userCode: record.userCode,
        status: record.status,
        app: appView(record.clientId)?.name ?? record.clientId ?? null,
      };
    },
    consentRequest: async (search) => {
      if (!auth.api.oauth2Consent) {
        throw new Failure(404, 'not_found', 'Not found.');
      }
      const signed = signedOAuthQuery(search);
      if (!(await verifySignedQuery(signed, resolved.config.secret))) {
        throw new Failure(
          400,
          'invalid_request',
          'This consent link is invalid or has expired.',
        );
      }
      const clientId = signed.get('client_id');
      if (!clientId) {
        throw new Failure(400, 'invalid_request', 'No client_id.');
      }
      const { adapter } = await auth.$context;
      const addresses = signed.getAll('resource');
      if (addresses.length > 1) {
        throw new Failure(
          400,
          'invalid_request',
          'An app may ask for one API at a time.',
        );
      }
      const api = (await keptThirdPartyApis(adapter)).get(addresses[0] ?? '');
      if (addresses.length === 1 && !api) {
        throw new Failure(
          400,
          'invalid_request',
          'The API this app asks for is not shared here.',
        );
      }
      const asked = [
        ...new Set((signed.get('scope') ?? '').split(' ').filter(Boolean)),
      ].filter(
        (name) =>
          Object.hasOwn(OPENID_SCOPES, name) ||
          (api !== undefined && Object.hasOwn(api.permissions, name)),
      );
      if (asked.length === 0) {
        throw new Failure(
          400,
          'invalid_request',
          api
            ? `This app asks for nothing that ${api.name} shares.`
            : 'This app did not say which API it wants to use.',
        );
      }
      return {
        client: await readClient(adapter, clientId),
        api: api?.name ?? null,
        scopes: describeScopes(asked, api).map((scope) => ({
          ...scope,
          optional: !Object.hasOwn(OPENID_SCOPES, scope.name),
        })),
      };
    },
  };

  const routes: Record<
    string,
    Partial<Record<'GET' | 'POST', (request: Request) => Promise<Response>>>
  > = {
    '/accounts': {
      GET: async (request) => json(await reads.accounts(request)),
    },
    '/accounts/switch': {
      POST: async (request) => {
        const userId = text(await readBody(request), 'userId');
        const { account } = await accountOf(request, userId);
        const { headers } = await auth.api.setActiveSession({
          headers: request.headers,
          body: { sessionToken: account.session.token },
          returnHeaders: true,
        });
        return json({ active: userId }, 200, headers.getSetCookie());
      },
    },
    '/accounts/sign-out': {
      POST: async (request) =>
        signOutAccount(request, text(await readBody(request), 'userId')),
    },
    '/sign-ins': {
      GET: async (request) => json({ signIns: await reads.signIns(request) }),
    },
    '/sign-ins/revoke': {
      POST: async (request) => {
        const body = await readBody(request);
        const id = text(body, 'id');
        const active = await requireShown(request, text(body, 'userId'));
        if (id === active.session.id) {
          return signOutAccount(request, active.user.id);
        }
        const { internalAdapter } = await auth.$context;
        const session = (
          await internalAdapter.listSessions(active.user.id)
        ).find((entry) => entry.id === id);
        if (!session) {
          throw new Failure(404, 'not_found', 'That sign-in is already gone.');
        }
        await internalAdapter.deleteSession(session.token);
        return json({ ok: true });
      },
    },
    '/sign-ins/revoke-others': {
      POST: async (request) => {
        const body = await readBody(request);
        const active = await requireShown(request, text(body, 'userId'));
        const { internalAdapter } = await auth.$context;
        const others = (
          await internalAdapter.listSessions(active.user.id)
        ).filter((entry) => entry.id !== active.session.id);
        await Promise.all(
          others.map((entry) => internalAdapter.deleteSession(entry.token)),
        );
        return json({ ok: true, revoked: others.length });
      },
    },
    '/sign-ins/note': {
      POST: async (request) => {
        const body = await readBody(request);
        const id = text(body, 'id');
        const note = noteIn(body);
        const { user } = await requireShown(request, text(body, 'userId'));
        const { adapter, internalAdapter } = await auth.$context;
        const sessions = await internalAdapter.listSessions(user.id);
        if (!sessions.some((session) => session.id === id)) {
          throw new Failure(404, 'not_found', 'That sign-in is already gone.');
        }
        await notesIn(adapter).write(user.id, { sessionId: id }, note);
        return json({ note: note || null });
      },
    },
    '/grants': {
      GET: async (request) => json({ grants: await reads.grants(request) }),
    },
    '/grants/note': {
      POST: async (request) => {
        const body = await readBody(request);
        const id = text(body, 'id');
        const note = noteIn(body);
        const { user } = await requireShown(request, text(body, 'userId'));
        const { adapter } = await auth.$context;
        if (!isShared || !(await holdsConnection(adapter, user.id, id))) {
          throw new Failure(404, 'not_found', 'That app has no access.');
        }
        await notesIn(adapter).write(user.id, { codeHash: id }, note);
        return json({ note: note || null });
      },
    },
    '/grants/revoke': {
      POST: async (request) => {
        const body = await readBody(request);
        const id = text(body, 'id');
        const { user } = await requireShown(request, text(body, 'userId'));
        const { adapter } = await auth.$context;
        if (!isShared || !(await removeGrant(adapter, user.id, id))) {
          throw new Failure(404, 'not_found', 'That app has no access.');
        }
        return json({ ok: true });
      },
    },
    '/device/request': {
      GET: async (request) => {
        const userCode = new URL(request.url).searchParams.get('user_code');
        if (!userCode) {
          throw new Failure(400, 'invalid_request', '"user_code" is required.');
        }
        return json(await reads.deviceRequest(userCode));
      },
    },
    '/device/answer': {
      POST: async (request) => {
        const body = await readBody(request);
        const userCode = text(body, 'userCode');
        const userId = text(body, 'userId');
        const approve = flag(body, 'approve');
        const note = approve ? noteIn(body) : '';
        const { account, accounts } = await accountOf(request, userId);
        const record = await pendingDeviceCode(userCode);
        if (record.status !== 'pending') {
          throw alreadyAnswered();
        }
        if (record.userId && record.userId !== userId) {
          if (!accounts.some((entry) => entry.user.id === record.userId)) {
            throw claimed();
          }
          const { adapter } = await auth.$context;
          await adapter.update({
            model: 'deviceCode',
            where: [
              { field: 'id', value: record.id },
              { field: 'status', value: 'pending' },
            ],
            update: { userId },
          });
        }
        const headers = bearer(account.session.token);
        await auth.api.deviceVerify({
          headers,
          query: { user_code: record.userCode },
        });
        if ((await pendingDeviceCode(record.userCode)).userId !== userId) {
          throw claimed();
        }
        if (note) {
          const { adapter } = await auth.$context;
          await notesIn(adapter).write(
            userId,
            { codeHash: await codeHash(record.deviceCode) },
            note,
          );
        }
        const status = approve ? 'approved' : 'denied';
        const { adapter } = await auth.$context;
        const answered = await adapter.incrementOne({
          model: 'deviceCode',
          where: [
            { field: 'id', value: record.id },
            { field: 'status', value: 'pending' },
            { field: 'userId', value: userId },
          ],
          increment: {},
          set: { status },
        });
        if (!answered) throw alreadyAnswered();
        return json({ status });
      },
    },
    '/consent/request': {
      GET: async (request) =>
        json(await reads.consentRequest(new URL(request.url).search)),
    },
    '/consent/answer': {
      POST: async (request) => {
        if (!auth.api.oauth2Consent) {
          throw new Failure(404, 'not_found', 'Not found.');
        }
        const body = await readBody(request);
        const query = text(body, 'query');
        const userId = text(body, 'userId');
        const accept = flag(body, 'accept');
        const chosen = chosenIn(body);
        const note = accept ? noteIn(body) : '';
        const { account } = await accountOf(request, userId);
        const { scopes: asked } = await reads.consentRequest(query);
        const allowed = asked.filter(
          ({ name, optional }) => !optional || !chosen || chosen.has(name),
        );
        if (
          accept &&
          asked.some(({ optional }) => optional) &&
          !allowed.some(({ optional }) => optional)
        ) {
          throw new Failure(
            400,
            'nothing_allowed',
            'Choose at least one thing to allow.',
          );
        }
        const response = await answerOAuth(
          new Request(`${resolved.origin}${AUTH_API_PATH}/oauth2/consent`, {
            method: 'POST',
            headers: {
              authorization: `Bearer ${account.session.token}`,
              'content-type': 'application/json',
              accept: 'application/json',
              origin: resolved.origin,
            },
            body: JSON.stringify({
              accept,
              ...(accept
                ? { scope: allowed.map(({ name }) => name).join(' ') }
                : {}),
              oauth_query: signedOAuthQuery(query).toString(),
            }),
          }),
        );
        const result = (await response.json().catch(() => ({}))) as {
          url?: string;
          redirect_uri?: string;
          error?: string;
          error_description?: string;
          message?: string;
        };
        if (!response.ok) {
          throw new Failure(
            response.status,
            result.error ?? 'failed',
            result.error_description ??
              result.message ??
              'Could not answer that request.',
          );
        }
        const url = result.url ?? result.redirect_uri;
        if (!url) {
          throw new Failure(500, 'server_error', 'No redirect was issued.');
        }
        const code = new URL(url, resolved.origin).searchParams.get('code');
        const stays = allowed.some(({ name }) => name === 'offline_access');
        if (note && code && stays) {
          const { adapter } = await auth.$context;
          await notesIn(adapter).write(
            userId,
            { codeHash: await codeHash(code) },
            note,
          );
        }
        return json({ url });
      },
    },
  };

  const handle = async (
    request: Request,
    apiPath: string,
  ): Promise<Response | undefined> => {
    const route = routes[apiPath];
    if (!route) return undefined;
    const endpoint = route[request.method as 'GET' | 'POST'];
    if (!endpoint) {
      return json(
        { error: 'method_not_allowed', message: 'Not allowed.' },
        405,
      );
    }
    if (
      request.method === 'POST' &&
      !resolved.isTrustedOrigin(request.headers.get('origin'))
    ) {
      return json({ error: 'forbidden', message: 'Untrusted origin.' }, 403);
    }
    try {
      return await endpoint(request);
    } catch (error) {
      if (error instanceof Failure) {
        return json(
          { error: error.code, message: error.message },
          error.status,
        );
      }
      if (isAPIError(error)) {
        const body = (error.body ?? {}) as {
          code?: string;
          error?: string;
          message?: string;
          error_description?: string;
        };
        return json(
          {
            error: body.error ?? body.code?.toLowerCase() ?? 'failed',
            message: body.error_description ?? body.message ?? error.message,
          },
          error.statusCode,
        );
      }
      throw error;
    }
  };

  return { handle, reads };
};
