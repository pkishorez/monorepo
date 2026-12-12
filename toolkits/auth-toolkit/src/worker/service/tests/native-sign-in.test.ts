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
