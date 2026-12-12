import { memory } from '../../database/memory/index.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { s256 } from '../browser/native-sign-in.js';
import {
  applyCookies,
  baseURL,
  cookies,
  get,
  makeWith,
  post,
  postAsProgram,
  signIn,
  whoIs,
  type Worker,
} from './fixture.js';

const scheme = 'app.example.notes';
const make = (overrides = {}) =>
  makeWith(memory)({ nativeSchemes: [scheme], ...overrides });

// RFC 7636 appendix B's own pair.
const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const challenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

const page = 'https://notes.example.com';

const location = (response: Response) => {
  expect(response.status).toBe(302);
  return new URL(response.headers.get('location')!);
};

/** Opens the sheet at `start`, and answers where it was sent. */
const start = (worker: Worker, query: string, cookie = '') =>
  get(worker, `/native/start?${query}`, cookie ? { cookie } : {});

/** The finish URL a start sends the sheet back to, after sign-in. */
const finishOf = async (worker: Worker, cookie = '') => {
  const login = location(
    await start(worker, `challenge=${challenge}&scheme=${scheme}`, cookie),
  );
  return login.searchParams.get('return_to')!;
};

const finish = (worker: Worker, path: string, cookie: string) =>
  worker.handler(new Request(`${baseURL}${path}`, { headers: { cookie } }));

/** A whole sheet: started, signed in as `email`, finished: the code. */
const sheet = async (worker: Worker, email = 'ada@example.com') => {
  const back = await finishOf(worker);
  const ada = await signIn(worker, email);
  const done = location(await finish(worker, back, ada.active));
  expect(done.protocol).toBe(`${scheme}:`);
  return { ada, code: done.searchParams.get('code')! };
};

const redeem = (
  worker: Worker,
  body: { code: string; verifier: string },
  cookie = '',
) => post(worker, '/native/redeem', body, { origin: page, cookie });

afterEach(() => {
  vi.useRealTimers();
});

describe('native sign-in', () => {
  it('pairs a verifier with its S256 challenge', async () => {
    expect(await s256(verifier)).toBe(challenge);
  });

  it('sends the sheet to the Login Screen, coming back to finish', async () => {
    const worker = make();
    const login = location(
      await start(worker, `challenge=${challenge}&scheme=${scheme}`),
    );
    expect(login.origin + login.pathname).toBe(`${baseURL}/login`);
    expect(login.searchParams.get('add_account')).toBe('1');
    expect(login.searchParams.get('return_to')).toMatch(
      /^\/api\/auth\/native\/finish\?state=[\w-]{43}$/,
    );
  });

  it('sends the sheet straight to Google with a provider, even when signed in there', async () => {
    const worker = make();
    const ada = await signIn(worker, 'ada@example.com');
    const google = await start(
      worker,
      `challenge=${challenge}&scheme=${scheme}&provider=google`,
      ada.active,
    );
    expect(location(google).hostname).toBe('accounts.google.com');
    expect(google.headers.getSetCookie().length).toBeGreaterThan(0);
  });

  it('refuses a scheme it does not list, never sending the sheet there', async () => {
    const worker = make();
    for (const query of [
      `challenge=${challenge}&scheme=evil.app`,
      `challenge=${challenge}&scheme=https`,
      `challenge=short&scheme=${scheme}`,
    ]) {
      const to = location(await start(worker, query));
      expect(to.origin + to.pathname).toBe(`${baseURL}/error`);
    }
  });

  it('is off without nativeSchemes', async () => {
    const worker = makeWith(memory)();
    expect(
      (await start(worker, `challenge=${challenge}&scheme=${scheme}`)).status,
    ).toBe(404);
  });

  it('refuses a native scheme that is a web one', () => {
    expect(() => make({ nativeSchemes: ['https'] })).toThrow(/native app/);
  });

  it('opens the app with a code once someone signed in after it started', async () => {
    const { code } = await sheet(make());
    expect(code).toMatch(/^[\w-]{43}$/);
  });

  it('mints no code for a Sign-in older than the sheet', async () => {
    const worker = make();
    const ada = await signIn(worker, 'ada@example.com');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 1000);
    const back = await finishOf(worker);
    const to = location(await finish(worker, back, ada.active));
    expect(to.origin + to.pathname).toBe(`${baseURL}/error`);
  });

  it('gives the web view a Sign-in of its own, beside its other Accounts', async () => {
    const worker = make();
    const mary = await signIn(worker, 'mary@example.com');
    const webView = cookies(mary.active, mary.account);
    const { ada, code } = await sheet(worker);

    const redeemed = await redeem(worker, { code, verifier }, webView);
    expect(redeemed.status).toBe(200);
    expect(await redeemed.json()).toEqual({ active: ada.user.id });
    const after = applyCookies(webView, redeemed);
    expect(await whoIs(worker, after)).toBe('ada@example.com');

    const listed = (await (
      await get(worker, '/accounts', { cookie: after })
    ).json()) as { active: string; accounts: Array<{ email: string }> };
    expect(listed.accounts.map(({ email }) => email).sort()).toEqual([
      'ada@example.com',
      'mary@example.com',
    ]);

    // A new Sign-in: the sheet's own is still there, and signing the
    // web view out leaves it.
    const context = await worker.auth.$context;
    const sessions = await context.internalAdapter.listSessions(ada.user.id);
    expect(sessions).toHaveLength(2);
    await post(
      worker,
      '/accounts/sign-out',
      { userId: ada.user.id },
      { cookie: after },
    );
    expect(await context.internalAdapter.findSession(ada.token)).not.toBeNull();
  });

  it('refuses a wrong verifier, a used code and an old one', async () => {
    const worker = make();
    const wrong = await sheet(worker);
    const refused = await redeem(worker, {
      code: wrong.code,
      verifier: 'x'.repeat(43),
    });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ error: 'invalid_code' });
    // A code tried once is spent, even with the wrong verifier.
    expect((await redeem(worker, { code: wrong.code, verifier })).status).toBe(
      400,
    );

    const used = await sheet(worker);
    expect((await redeem(worker, { code: used.code, verifier })).status).toBe(
      200,
    );
    expect((await redeem(worker, { code: used.code, verifier })).status).toBe(
      400,
    );

    const old = await sheet(worker);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 4 * 60 * 1000);
    expect((await redeem(worker, { code: old.code, verifier })).status).toBe(
      400,
    );
  });

  it('redeems only from an origin under the Shared Cookie Domain', async () => {
    const worker = make();
    const { code } = await sheet(worker);
    const response = await post(
      worker,
      '/native/redeem',
      { code, verifier },
      { origin: 'https://evil.test' },
    );
    expect(response.status).toBe(403);
  });
});

describe('native sign-in as a Device', () => {
  const app = 'capacitor://localhost';
  const makeDevice = () => make({ deviceOrigins: [app, 'https://localhost'] });
  const WEB_VIEW =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';

  const redeemAsDevice = (
    worker: Worker,
    body: Record<string, unknown>,
    headers: Record<string, string> = { origin: app },
  ) =>
    postAsProgram(
      worker,
      '/native/redeem',
      { as: 'device', ...body },
      { 'user-agent': WEB_VIEW, ...headers },
    );

  it('gives the Device a token of a Sign-in of its own, and no cookie', async () => {
    const worker = makeDevice();
    const { ada, code } = await sheet(worker);
    const redeemed = await redeemAsDevice(worker, {
      code,
      verifier,
      name: 'connect/1.4.0 (iPhone)',
    });
    expect(redeemed.status).toBe(200);
    expect(redeemed.headers.getSetCookie()).toEqual([]);
    const { token } = (await redeemed.json()) as { token: string };
    expect(token).not.toBe(ada.token);

    const session = (await (
      await get(worker, '/get-session', {
        authorization: `Bearer ${token}`,
        origin: app,
      })
    ).json()) as { user: { email: string } };
    expect(session.user.email).toBe('ada@example.com');

    const context = await worker.auth.$context;
    const found = await context.internalAdapter.findSession(token);
    expect(found?.session.userAgent).toBe('connect/1.4.0 (iPhone)');
  });

  it('names the Sign-in by the web view when the name is not a Device name', async () => {
    const worker = makeDevice();
    const { code } = await sheet(worker);
    const redeemed = await redeemAsDevice(worker, {
      code,
      verifier,
      name: 'not a name',
    });
    const { token } = (await redeemed.json()) as { token: string };
    const context = await worker.auth.$context;
    const found = await context.internalAdapter.findSession(token);
    expect(found?.session.userAgent).toBe(WEB_VIEW);
  });

  it('redeems with no origin and from any origin, the verifier being the proof', async () => {
    const worker = makeDevice();
    const first = await sheet(worker);
    expect(
      (await redeemAsDevice(worker, { code: first.code, verifier }, {})).status,
    ).toBe(200);
    const second = await sheet(worker);
    expect(
      (
        await redeemAsDevice(
          worker,
          { code: second.code, verifier },
          { origin: 'https://elsewhere.test' },
        )
      ).status,
    ).toBe(200);
  });

  it('ignores a cookie sent with it', async () => {
    const worker = makeDevice();
    const mary = await signIn(worker, 'mary@example.com');
    const { code } = await sheet(worker);
    const redeemed = await redeemAsDevice(
      worker,
      {
        code,
        verifier,
      },
      { origin: app, cookie: cookies(mary.active, mary.account) },
    );
    expect(redeemed.headers.getSetCookie()).toEqual([]);
    const { token } = (await redeemed.json()) as { token: string };
    const context = await worker.auth.$context;
    const found = await context.internalAdapter.findSession(token);
    expect(found?.user.email).toBe('ada@example.com');
  });

  it('refuses a wrong verifier and a used code, as for a web view', async () => {
    const worker = makeDevice();
    const { code } = await sheet(worker);
    const wrong = await redeemAsDevice(worker, {
      code,
      verifier: 'x'.repeat(43),
    });
    expect(wrong.status).toBe(400);
    expect(await wrong.json()).toMatchObject({ error: 'invalid_code' });
    expect((await redeemAsDevice(worker, { code, verifier })).status).toBe(400);

    const used = await sheet(worker);
    expect(
      (await redeemAsDevice(worker, { code: used.code, verifier })).status,
    ).toBe(200);
    expect(
      (await redeemAsDevice(worker, { code: used.code, verifier })).status,
    ).toBe(400);
    expect(
      (await redeemAsDevice(worker, { code: 'made-up', verifier })).status,
    ).toBe(400);
  });

  it('signs its Sign-in out with the bearer from its own origin', async () => {
    const worker = makeDevice();
    const { code } = await sheet(worker);
    const { token } = (await (
      await redeemAsDevice(worker, { code, verifier })
    ).json()) as { token: string };
    const out = await postAsProgram(
      worker,
      '/sign-out',
      {},
      { authorization: `Bearer ${token}`, origin: app },
    );
    expect(out.status).toBe(200);
    expect(out.headers.get('access-control-allow-origin')).toBe(app);
    const context = await worker.auth.$context;
    expect(await context.internalAdapter.findSession(token)).toBeNull();
  });
});

describe('deviceOrigins', () => {
  const app = 'capacitor://localhost';
  const makeDevice = () => make({ deviceOrigins: [app, 'https://localhost'] });

  const preflight = (worker: Worker, path: string, from = app) =>
    worker.handler(
      new Request(`${baseURL}/api/auth${path}`, {
        method: 'OPTIONS',
        headers: {
          origin: from,
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'authorization, content-type',
        },
      }),
    );

  it('lets a Device origin call what a Device calls, without credentials', async () => {
    const worker = makeDevice();
    for (const path of ['/get-session', '/sign-out', '/native/redeem']) {
      for (const from of [app, 'https://localhost']) {
        const answer = await preflight(worker, path, from);
        expect(answer.status).toBe(204);
        expect(answer.headers.get('access-control-allow-origin')).toBe(from);
        expect(answer.headers.get('access-control-allow-headers')).toBe(
          'authorization, content-type, expect-user',
        );
        expect(answer.headers.get('access-control-allow-credentials')).toBe(
          null,
        );
      }
    }
    const session = await get(worker, '/get-session', { origin: app });
    expect(session.headers.get('access-control-allow-origin')).toBe(app);
    expect(session.headers.get('access-control-allow-credentials')).toBe(null);
  });

  it('answers nothing else to a Device origin, and nothing to another origin', async () => {
    const worker = makeDevice();
    for (const path of ['/accounts', '/accounts/switch', '/device/token']) {
      const answer = await preflight(worker, path);
      expect(answer.status).toBe(403);
      expect(answer.headers.get('access-control-allow-origin')).toBe(null);
    }
    const other = await preflight(worker, '/get-session', 'ionic://localhost');
    expect(other.status).toBe(403);
    const off = await preflight(make(), '/get-session');
    expect(off.status).toBe(403);
  });

  it('keeps credentials for origins under the Shared Cookie Domain', async () => {
    const answer = await preflight(
      makeDevice(),
      '/get-session',
      'https://notes.example.com',
    );
    expect(answer.headers.get('access-control-allow-credentials')).toBe('true');
  });

  it('refuses what is not an origin', () => {
    for (const bad of ['*', 'capacitor://localhost/', 'localhost', 'null']) {
      expect(() => make({ deviceOrigins: [bad] })).toThrow(/not an origin/);
    }
  });
});
