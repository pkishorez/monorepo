import { createServer } from 'node:http';
import { makeSignature } from 'better-auth/crypto';
import { App, authWorker } from '../dist/worker/worker.js';
import { memory } from '../dist/worker/service/database/memory.js';

const PORT = Number(process.env.PORT ?? 8787);
const DELAY = Number(process.env.API_DELAY_MS ?? 0);
const url = `http://auth.acme.localhost:${PORT}`;
const secret = 'harness-secret-harness-secret-harness';

const NOTES = 'https://notes.acme.localhost';
const CALENDAR = 'https://calendar.acme.localhost';
const APPS = {
  Claude: 'https://claude.example/oauth.json',
  'Quick Notes': 'https://quick-notes.example/oauth.json',
};
type AppName = keyof typeof APPS;

const apiPage = (
  address: string,
  name: string,
  permissions: Record<string, string>,
) =>
  [
    `${address}/.well-known/oauth-protected-resource`,
    {
      resource: address,
      resource_name: name,
      kestack_permissions: Object.entries(permissions).map(([each, words]) => ({
        name: each,
        words,
      })),
    },
  ] as const;

const callback = (app: AppName) => `${new URL(APPS[app]).origin}/callback`;

const online = new Map<string, unknown>([
  apiPage(NOTES, 'Notes', {
    'Notes.read': 'Read your notes',
    'Notes.write': 'Create and edit your notes',
    'Notes.share': 'Share your notes with other people',
  }),
  apiPage(CALENDAR, 'Calendar', { 'Calendar.read': 'See your calendar' }),
  ...Object.entries(APPS).map(
    ([name, id]) =>
      [
        id,
        {
          client_id: id,
          client_name: name,
          client_uri: new URL(id).origin,
          redirect_uris: [callback(name as AppName)],
          token_endpoint_auth_method: 'none',
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
        },
      ] as const,
  ),
]);
const reachOut = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const page = online.get(input instanceof Request ? input.url : `${input}`);
  return page
    ? Promise.resolve(Response.json(page))
    : reachOut(input as RequestInfo, init);
};

const worker = authWorker({
  url,
  secret,
  signIn: {
    google: { clientId: 'harness', clientSecret: 'harness' },
    ...(process.env.MAX_ACCOUNTS
      ? { maxAccounts: Number(process.env.MAX_ACCOUNTS) }
      : {}),
  },
  database: memory(),
  cookieDomain: 'acme.localhost',
  brand: {
    name: 'Acme',
    ...(process.env.ACCENT ? { accent: process.env.ACCENT } : {}),
  },
  apps: {
    'acme-cli': App.Cli({ name: 'Acme CLI' }),
    'acme-phone': App.Native({
      name: 'Acme',
      scheme: 'dev.acme.app',
      origins: ['capacitor://localhost'],
    }),
  },
  thirdPartyApis: [NOTES, CALENDAR],
});

const CHROME_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const SAFARI_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const FIREFOX_WIN =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0';

const context = await worker.auth.$context;
const people = {
  ada: { email: 'ada@acme.dev', name: 'Ada Lovelace' },
  grace: { email: 'grace@acme.dev', name: 'Grace Hopper' },
  alan: {
    email: 'alan.mathison.turing@cryptanalysis.bletchley-park.example',
    name: 'Alan Turing',
  },
};
const users: Record<string, { id: string }> = {};
for (const [key, person] of Object.entries(people)) {
  users[key] = await context.internalAdapter.createUser(
    { ...person, emailVerified: true },
    { method: 'email-password' },
  );
}

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const session = async (
  userId: string,
  userAgent: string,
  { minutes = 0, app }: { minutes?: number; app?: string } = {},
) => {
  const made = await context.internalAdapter.createSession(userId, false, {
    userAgent,
  });
  await context.adapter.update({
    model: 'session',
    where: [{ field: 'id', value: made.id }],
    update: {
      ...(app ? { app } : {}),
      ...(minutes > 0
        ? { updatedAt: ago(minutes), createdAt: ago(minutes * 30) }
        : {}),
    },
  });
  return made;
};

const ada = users.ada!.id;
await session(ada, FIREFOX_WIN, { minutes: 60 * 26 });
await session(ada, 'acme-cli/1.4.0 (ada-mbp)', {
  minutes: 35,
  app: 'acme-cli',
});
await session(ada, SAFARI_IPHONE, { minutes: 120, app: 'acme-phone' });
const server = await session(ada, 'acme-cli/1.4.0 (build-server)', {
  minutes: 60 * 50,
  app: 'acme-cli',
});

const cookieName = context.authCookies.sessionToken.name;
const cookiesFor = async (keys: string[]) => {
  const set: string[] = [];
  for (const [index, key] of keys.entries()) {
    const made = await session(users[key]!.id, CHROME_MAC);
    const value = encodeURIComponent(
      `${made.token}.${await makeSignature(made.token, secret)}`,
    );
    set.push(
      `${cookieName}_multi-${made.token.toLowerCase()}=${value}; Path=/; Domain=acme.localhost; HttpOnly; SameSite=Lax`,
    );
    if (index === 0)
      set.push(
        `${cookieName}=${value}; Path=/; Domain=acme.localhost; HttpOnly; SameSite=Lax`,
      );
  }
  return set;
};

const VERIFIER = 'v'.repeat(64);
const authorizeUrl = async (app: AppName, api: string, scopes: string[]) => {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(VERIFIER),
  );
  return `${url}/api/auth/oauth2/authorize?${new URLSearchParams({
    response_type: 'code',
    client_id: APPS[app],
    redirect_uri: callback(app),
    scope: ['openid', ...scopes, 'offline_access'].join(' '),
    state: 'harness',
    code_challenge: Buffer.from(digest).toString('base64url'),
    code_challenge_method: 'S256',
    resource: api,
  })}`;
};

const fromAda = {
  cookie: (await cookiesFor(['ada']))
    .map((cookie) => cookie.split(';')[0])
    .join('; '),
  'content-type': 'application/json',
  origin: url,
};
const post = (path: string, body: unknown) =>
  worker.handler(
    new Request(`${url}/api/auth${path}`, {
      method: 'POST',
      headers: fromAda,
      body: JSON.stringify(body),
    }),
  );

const connect = async (
  app: AppName,
  api: string,
  scopes: string[],
  note = '',
) => {
  const asked = await worker.handler(
    new Request(await authorizeUrl(app, api, scopes), { headers: fromAda }),
  );
  const consent = new URL(asked.headers.get('location')!, url);
  const answered = await post('/consent/answer', {
    query: consent.search.slice(1),
    userId: ada,
    accept: true,
    note,
  });
  const allowed = (await answered.json()) as { url: string };
  await worker.handler(
    new Request(`${url}/api/auth/oauth2/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: new URL(allowed.url).searchParams.get('code')!,
        redirect_uri: callback(app),
        client_id: APPS[app],
        code_verifier: VERIFIER,
        resource: api,
      }),
    }),
  );
};

await connect('Claude', NOTES, ['Notes.read', 'Notes.write'], 'Work laptop');
await connect('Claude', CALENDAR, ['Calendar.read']);
await connect('Quick Notes', NOTES, ['Notes.read']);
await post('/sign-ins/note', {
  id: server.id,
  userId: ada,
  note: 'The one in the cupboard',
});

const harness = async (request: Request): Promise<Response | undefined> => {
  const at = new URL(request.url);
  if (at.pathname === '/api/__harness/sign-in') {
    const as = at.searchParams.get('as') ?? 'both';
    const keys = as === 'both' ? ['ada', 'grace'] : as.split(',');
    const headers = new Headers({
      location: at.searchParams.get('to') ?? '/',
    });
    for (const cookie of await cookiesFor(keys))
      headers.append('set-cookie', cookie);
    return new Response(null, { status: 302, headers });
  }
  if (at.pathname === '/api/__harness/device') {
    const response = await worker.handler(
      new Request(`${url}/api/auth/device/code`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ client_id: 'acme-cli' }),
      }),
    );
    const code = (await response.json()) as { user_code: string };
    const account = at.searchParams.get('account');
    const query = new URLSearchParams({ code: code.user_code });
    if (account) query.set('account', account);
    return new Response(null, {
      status: 302,
      headers: { location: `/device?${query}` },
    });
  }
  if (at.pathname === '/api/__harness/consent') {
    return new Response(null, {
      status: 302,
      headers: {
        location: await authorizeUrl('Claude', NOTES, [
          'Notes.read',
          'Notes.write',
          'Notes.share',
        ]),
      },
    });
  }
  return undefined;
};

createServer(async (incoming, outgoing) => {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [key, value] of Object.entries(incoming.headers)) {
    if (Array.isArray(value))
      value.forEach((each) => headers.append(key, each));
    else if (value !== undefined) headers.set(key, value);
  }
  const request = new Request(`${url}${incoming.url}`, {
    method: incoming.method,
    headers,
    ...(chunks.length > 0 ? { body: Buffer.concat(chunks) } : {}),
  });
  try {
    if (DELAY > 0 && !new URL(request.url).pathname.startsWith('/assets/'))
      await new Promise((resolve) => setTimeout(resolve, DELAY));
    const response =
      (await harness(request)) ?? (await worker.handler(request));
    const out: Record<string, string | string[]> = {};
    response.headers.forEach((value, key) => {
      if (key !== 'set-cookie') out[key] = value;
    });
    const cookies = response.headers.getSetCookie();
    if (cookies.length > 0) out['set-cookie'] = cookies;
    outgoing.writeHead(response.status, out);
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    outgoing.writeHead(500).end(String(error));
  }
}).listen(PORT, () =>
  console.log(
    `pages harness on ${url}${DELAY > 0 ? `, every answer held ${DELAY}ms` : ''}`,
  ),
);
