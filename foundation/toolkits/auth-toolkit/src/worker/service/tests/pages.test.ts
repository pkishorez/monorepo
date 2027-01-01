import { makeSignature } from 'better-auth/crypto';
import { describe, expect, it } from 'vitest';
import { memory } from '../database/memory.js';
import { makeAuthWorker } from '../service.js';
import {
  baseURL,
  config,
  cookies,
  post,
  postAsProgram,
  secret,
  signIn,
} from './fixture.js';

const make = (overrides: Partial<Parameters<typeof makeAuthWorker>[0]> = {}) =>
  makeAuthWorker({
    ...config,
    database: memory(),
    thirdPartyApis: [API],
    ...overrides,
  });

const API = 'https://api.example.com';

type Worker = ReturnType<typeof make>;

interface Answer {
  readonly _tag: 'Ready' | 'Redirect';
  readonly to?: string;
  readonly data?: Record<string, any>;
}

const ask = async (
  worker: Worker,
  path: string,
  cookie = '',
  headers: Record<string, string> = {},
) => {
  const response = await worker.handler(
    new Request(`${baseURL}/pages/api${path}`, {
      headers: {
        ...(cookie ? { cookie } : {}),
        'sec-fetch-site': 'same-origin',
        ...headers,
      },
    }),
  );
  const text = await response.text();
  return {
    response,
    text,
    answer: (response.ok ? JSON.parse(text) : undefined) as Answer,
  };
};

const twoAccounts = async (worker: Worker) => {
  const ada = await signIn(worker, 'ada@example.com');
  const mary = await signIn(worker, 'mary@example.com');
  const laptop = await signIn(
    worker,
    'mary@example.com',
    'acme-cli/1.4.0 (mary-mbp)',
  );
  return {
    ada,
    mary,
    laptop,
    tokens: [ada.token, mary.token, laptop.token],
    cookie: cookies(mary.active, ada.account, mary.account),
  };
};

const grant = async (worker: Worker, userId: string) => {
  const { adapter } = await worker.auth.$context;
  await adapter.create({
    model: 'oauthClient',
    data: {
      clientId: 'notes-mcp',
      name: 'Claude',
      redirectUris: ['https://claude.ai/callback'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });
  await adapter.create({
    model: 'oauthResource',
    data: {
      identifier: API,
      name: 'Notes API',
      metadata: { permissions: { 'notes:read': 'Read your notes' } },
    },
  });
  await adapter.create({
    model: 'oauthRefreshToken',
    data: {
      token: 'refresh-1',
      clientId: 'notes-mcp',
      userId,
      authorizationCodeId: 'connection-1',
      resources: [API],
      scopes: ['openid', 'notes:read'],
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
};

const signedQuery = async (clientId: string) => {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: 'https://claude.ai/callback',
    scope: 'openid notes:read',
    resource: API,
    state: 'state-1',
    exp: `${Math.floor(Date.now() / 1000) + 3600}`,
  });
  for (const name of [...new Set([...params.keys(), 'ba_param'])].sort())
    params.append('ba_param', name);
  const canonical = new URLSearchParams(
    [...params.entries()].sort(([a, x], [b, y]) =>
      a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0,
    ),
  );
  params.append('sig', await makeSignature(canonical.toString(), secret));
  return params.toString();
};

describe('the Pages API', () => {
  it('is never kept by a cache, and never read from another site', async () => {
    const worker = make();
    const { cookie } = await twoAccounts(worker);
    const { response } = await ask(worker, '/home', cookie);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type')).toBe('application/json');
    for (const site of ['cross-site', 'same-site']) {
      const elsewhere = await ask(worker, '/home', cookie, {
        'sec-fetch-site': site,
      });
      expect(elsewhere.response.status).toBe(403);
      expect(elsewhere.text).not.toContain('mary@example.com');
    }
  });

  it('answers only GET, and only for its pages', async () => {
    const worker = make();
    const post = await worker.handler(
      new Request(`${baseURL}/pages/api/home`, { method: 'POST' }),
    );
    expect(post.status).toBe(405);
    expect((await ask(worker, '/nowhere')).response.status).toBe(404);
  });

  it('reads the Theme from the cookie', async () => {
    const worker = make();
    for (const [cookie, theme] of [
      ['theme=dark', 'dark'],
      ['other=1; theme=light', 'light'],
      ['theme=sepia', null],
    ] as const) {
      const { answer } = await ask(worker, '/error', cookie);
      expect(answer.data?.theme, cookie).toBe(theme);
    }
  });

  it('says how many Accounts one browser may hold, 5 unless given', async () => {
    for (const [maxAccounts, expected] of [
      [undefined, 5],
      [3, 3],
    ] as const) {
      const { answer } = await ask(
        make({ signIn: { ...config.signIn, maxAccounts } }),
        '/error',
      );
      expect(answer.data, `maxAccounts ${maxAccounts}`).toMatchObject({
        brand: { name: 'Example', logo: null, accent: null },
        maxAccounts: expected,
        cookieDomain: 'example.com',
        origin: baseURL,
      });
    }
  });
});

describe('the Home Page', () => {
  it('reads the Accounts, Sign-ins and Grants, and no token', async () => {
    const worker = make();
    const { mary, tokens, cookie } = await twoAccounts(worker);
    await grant(worker, mary.user.id);
    const { answer, text } = await ask(worker, '/home', cookie);
    expect(answer._tag).toBe('Ready');
    expect(answer.data?.accounts.active).toBe(mary.user.id);
    expect(answer.data?.accounts.list).toHaveLength(2);
    expect(text).toContain('acme-cli on mary-mbp');
    expect(answer.data?.grants[0]).toMatchObject({
      client: { name: 'Claude' },
      connections: [{ api: 'Notes API' }],
    });
    for (const token of tokens) expect(text).not.toContain(token);
  });

  it('sends a signed-out visitor to the Login Screen', async () => {
    const { answer } = await ask(make(), '/home');
    expect(answer).toEqual({ _tag: 'Redirect', to: '/login?return_to=%2F' });
  });
});

describe('the Device Screen', () => {
  it('reads the code, unclaimed', async () => {
    const worker = make();
    const { tokens, cookie } = await twoAccounts(worker);
    const { user_code } = (await (
      await postAsProgram(worker, '/device/code', { client_id: 'acme-cli' })
    ).json()) as { user_code: string };
    const { answer, text } = await ask(
      worker,
      `/device?code=${user_code}&account=ada@example.com`,
      cookie,
    );
    expect(answer.data?.lookup).toMatchObject({
      _tag: 'Found',
      status: 'pending',
      app: 'Acme CLI',
    });
    for (const token of tokens) expect(text).not.toContain(token);
    const { adapter } = await worker.auth.$context;
    const record = await adapter.findOne<{ userId: string | null }>({
      model: 'deviceCode',
      where: [{ field: 'userCode', value: user_code }],
    });
    expect(record?.userId ?? null).toBeNull();
  });

  it('says what is wrong with a code that matches nothing', async () => {
    const worker = make();
    const { cookie } = await twoAccounts(worker);
    const { answer } = await ask(worker, '/device?code=NOPE1234', cookie);
    expect(answer.data?.lookup).toMatchObject({
      _tag: 'Failed',
      code: 'invalid_code',
    });
  });

  it('with no code, looks nothing up', async () => {
    const { answer } = await ask(make(), '/device');
    expect(answer.data?.lookup).toBeNull();
  });
});

describe('the Login Screen', () => {
  it('sends a signed-in visitor back where return_to says', async () => {
    const worker = make();
    const { cookie } = await twoAccounts(worker);
    const { answer } = await ask(worker, '/login?return_to=/device', cookie);
    expect(answer).toEqual({ _tag: 'Redirect', to: `${baseURL}/device` });
  });

  it('sends a signed-in visitor to an app under the Shared Cookie Domain, and nowhere else', async () => {
    const worker = make();
    const { cookie } = await twoAccounts(worker);
    const app = await ask(
      worker,
      `/login?return_to=${encodeURIComponent('https://notes.example.com/x')}`,
      cookie,
    );
    expect(app.answer.to).toBe('https://notes.example.com/x');
    for (const away of ['https://evil.test/x', '//evil.test/x']) {
      const { answer } = await ask(
        worker,
        `/login?return_to=${encodeURIComponent(away)}`,
        cookie,
      );
      expect(answer.to).toBe(`${baseURL}/`);
    }
  });

  it('stays to add another Account', async () => {
    const worker = make();
    const { cookie } = await twoAccounts(worker);
    const { answer } = await ask(worker, '/login?add_account=1', cookie);
    expect(answer._tag).toBe('Ready');
  });

  it('stays for a signed authorization, and names the app it continues to', async () => {
    const worker = make();
    const { mary, cookie } = await twoAccounts(worker);
    await grant(worker, mary.user.id);
    const search = await signedQuery('notes-mcp');
    const { answer } = await ask(worker, `/login?${search}`, cookie);
    expect(answer._tag).toBe('Ready');
    expect(answer.data?.continuing).toBe('Claude');
  });

  it('names the app a device sign-in continues to', async () => {
    const worker = make();
    const { user_code } = (await (
      await postAsProgram(worker, '/device/code', { client_id: 'acme-cli' })
    ).json()) as { user_code: string };
    const back = encodeURIComponent(`/device?code=${user_code}`);
    const { answer } = await ask(worker, `/login?return_to=${back}`);
    expect(answer.data?.continuing).toBe('Acme CLI');
  });
});

describe('the Consent Screen', () => {
  it('reads the request from its signed query', async () => {
    const worker = make();
    const { mary, cookie } = await twoAccounts(worker);
    await grant(worker, mary.user.id);
    const search = await signedQuery('notes-mcp');
    const { answer } = await ask(worker, `/consent?${search}`, cookie);
    expect(answer.data?.request).toMatchObject({
      _tag: 'Found',
      client: { name: 'Claude' },
      api: 'Notes API',
    });
    expect(
      new URLSearchParams(answer.data?.request.query as string).get('sig'),
    ).toBe(new URLSearchParams(search).get('sig'));
  });

  it('says a request without a valid signature cannot be answered', async () => {
    const worker = make();
    const { cookie } = await twoAccounts(worker);
    const forged = (await signedQuery('notes-mcp')).replace(
      'state-1',
      'state-2',
    );
    for (const path of ['/consent?client_id=x', `/consent?${forged}`]) {
      const { answer } = await ask(worker, path, cookie);
      expect(answer.data?.request._tag).toBe('Invalid');
    }
  });
});

describe('with no API shared, as a deployment starts', () => {
  it('shows a person their sign-ins, and no other apps', async () => {
    const worker = make({ thirdPartyApis: undefined });
    const ada = await signIn(worker, 'ada@example.com');
    const { answer } = await ask(
      worker,
      '/home',
      cookies(ada.active, ada.account),
    );
    expect(answer._tag).toBe('Ready');
    expect(answer.data).toMatchObject({
      signIns: [{ current: true }],
      grants: [],
    });
  });

  it('has no connection to write about or to remove', async () => {
    const worker = make({ thirdPartyApis: undefined });
    const ada = await signIn(worker, 'ada@example.com');
    for (const path of ['/grants/note', '/grants/revoke']) {
      const response = await post(
        worker,
        path,
        { id: 'nothing', userId: ada.user.id, note: 'Mine' },
        { cookie: cookies(ada.active), origin: baseURL },
      );
      expect(response.status).toBe(404);
    }
  });
});
