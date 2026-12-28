import { Effect } from 'effect';
import { describe, expect, it, vi } from 'vitest';

import type { Principal } from '../../../guard/index.js';
import type { Callers } from '../../contract/index.js';
import { guardOf, websiteList } from '../index.js';

describe('websites', () => {
  it('takes exact origins, app schemes and every site under a domain', () => {
    const isListed = websiteList([
      'https://app.example.com/',
      'capacitor://localhost',
      'https://*.example.org',
      'http://*.example.net:8080',
    ]);
    for (const origin of [
      'https://app.example.com',
      'capacitor://localhost',
      'https://a.example.org',
      'https://a.b.example.org',
      'http://a.example.net:8080',
    ])
      expect(isListed(origin), origin).toBe(true);
    for (const origin of [
      'http://app.example.com',
      'https://app.example.com.evil.com',
      'https://example.org',
      'http://a.example.org',
      'https://a.example.org:8443',
      'https://evilexample.org',
      'http://a.example.net',
      'https://a.example.org.evil.com',
      'null',
      '',
    ])
      expect(isListed(origin), origin).toBe(false);
  });

  it('refuses a pattern that trusts everyone, and an address with a path', () => {
    for (const website of [
      '*',
      'https://*',
      'https://*.com',
      'https://app.*.com',
      'https://example.com/app',
      'example.com',
      '',
    ])
      expect(() => websiteList([website]), website).toThrow(/not a website/);
  });

  it('lists nobody for none', () => {
    expect(websiteList('none')('https://app.example.com')).toBe(false);
  });
});

const signedIn = (app: string | null): Principal => ({
  kind: 'session',
  user: { id: 'ada', email: 'ada@example.com', name: 'Ada' },
  session: { id: 's1', expiresAt: new Date(0) },
  app,
});

const outcome = async (
  callers: Partial<Callers>,
  headers: Record<string, string>,
  principal: Principal | null = signedIn(null),
) => {
  const asked = vi.fn();
  const guard = guardOf({
    name: 'Todos',
    address: 'https://todos.example.com',
    authWorker: 'https://auth.example.com',
    callers: {
      websites: 'none',
      apps: 'none',
      thirdParties: 'none',
      ...callers,
    },
    resolve: () =>
      Effect.sync(() => {
        asked();
        return principal && { principal, refreshedCookies: [] };
      }),
  });
  const result = await Effect.runPromise(
    Effect.result(
      guard.resolve(new Request('https://todos.example.com', { headers })),
    ),
  );
  return {
    asked: asked.mock.calls.length > 0,
    outcome:
      result._tag === 'Success'
        ? result.success && 'in'
        : (result.failure as { reason: string }).reason,
  };
};

describe('who an API lets in', () => {
  const website = { websites: ['https://app.example.com'] };
  const cookie = { cookie: 'session=abc' };

  it('takes a cookie from a listed website, or a page of its own', async () => {
    for (const headers of [
      { ...cookie, origin: 'https://app.example.com' },
      { ...cookie, 'sec-fetch-site': 'same-origin' },
      {
        ...cookie,
        origin: 'https://todos.example.com',
        'sec-fetch-site': 'same-origin',
      },
    ])
      expect(await outcome(website, headers)).toEqual({
        asked: true,
        outcome: 'in',
      });
  });

  it('refuses a cookie from anywhere else before asking who it is', async () => {
    for (const headers of [
      { ...cookie, origin: 'https://evil.example.com' },
      {
        ...cookie,
        origin: 'https://evil.example.com',
        'sec-fetch-site': 'same-site',
      },
      cookie,
      { ...cookie, 'sec-fetch-site': 'none' },
    ])
      expect(await outcome(website, headers)).toMatchObject({ asked: false });
    expect(
      await outcome(
        {},
        {
          ...cookie,
          origin: 'https://todos.example.com',
          'sec-fetch-site': 'same-origin',
        },
      ),
    ).toMatchObject({ asked: false });
  });

  it('takes a token of a listed app from any page, and refuses another app', async () => {
    const bearer = {
      authorization: 'Bearer abc',
      origin: 'capacitor://localhost',
    };
    const apps = { apps: ['todos-cli'] };
    expect(await outcome(apps, bearer, signedIn('todos-cli'))).toMatchObject({
      outcome: 'in',
    });
    expect(await outcome(apps, bearer, signedIn('other'))).toMatchObject({
      outcome: 'The app other may not call this API',
    });
    expect(await outcome({}, bearer, signedIn('todos-cli'))).toMatchObject({
      outcome: 'No app may call this API',
    });
  });

  it('takes a Sign-in from before apps were recorded, unless no app may call', async () => {
    const bearer = { authorization: 'Bearer abc' };
    expect(
      await outcome({ apps: ['todos-cli'] }, bearer, signedIn(null)),
    ).toMatchObject({ outcome: 'in' });
    expect(await outcome({}, bearer, signedIn(null))).toMatchObject({
      outcome: 'No app may call this API',
    });
  });

  it('lets no app in with an empty list, as with none', async () => {
    const bearer = { authorization: 'Bearer abc' };
    expect(await outcome({ apps: [] }, bearer, signedIn(null))).toMatchObject({
      outcome: 'No app may call this API',
    });
  });

  it('refuses an app it does not list, though its Sign-in came as a cookie', async () => {
    const page = { ...cookie, origin: 'https://app.example.com' };
    expect(await outcome(website, page, signedIn('todos-cli'))).toMatchObject({
      outcome: 'No app may call this API',
    });
    expect(
      await outcome(
        { ...website, apps: ['todos-phone'] },
        page,
        signedIn('todos-phone'),
      ),
    ).toMatchObject({ outcome: 'in' });
  });

  it.each(['', ' ', 'x'.repeat(201)])(
    'needs a name a person can read: "%s"',
    (name) => {
      expect(() =>
        guardOf({
          name,
          address: 'https://todos.example.com',
          authWorker: 'https://auth.example.com',
          callers: { websites: 'none', apps: 'none', thirdParties: 'none' },
          resolve: () => Effect.succeed(null),
        }),
      ).toThrow(/name/);
    },
  );

  it('needs an address', () => {
    expect(() =>
      guardOf({
        name: 'Todos',
        address: 'todos',
        authWorker: 'https://auth.example.com',
        callers: { websites: 'none', apps: 'none', thirdParties: 'none' },
        resolve: () => Effect.succeed(null),
      }),
    ).toThrow(/web address/);
  });
});
