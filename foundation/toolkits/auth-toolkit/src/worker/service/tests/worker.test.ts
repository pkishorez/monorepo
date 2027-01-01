import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  authHandler: vi.fn(async () =>
    Promise.resolve(
      new Response('ok', { headers: { Vary: 'Accept-Encoding' } }),
    ),
  ),
  betterAuth: vi.fn(),
}));

vi.mock('better-auth', () => ({ betterAuth: mocks.betterAuth }));

import { authWorker, makeAuthWorker } from '../service.js';
import { App } from '../shared/index.js';

const config = {
  url: 'https://auth.example.com',
  secret: 'test-secret-test-secret-test-secret',
  database: {} as never,
  signIn: { google: { clientId: 'test', clientSecret: 'test' } },
  cookieDomain: '.example.com',
  brand: { name: 'Example' },
};

const options = (call = 0) => mocks.betterAuth.mock.calls[call]?.[0];
const pluginIds = (call = 0) =>
  options(call).plugins.map((plugin: { id: string }) => plugin.id);

const fromOrigin = (origin: string, init: RequestInit = {}) =>
  new Request('https://auth.example.com/api/auth/get-session', {
    ...init,
    headers: { Origin: origin, ...init.headers },
  });

describe('authWorker', () => {
  beforeEach(() => {
    mocks.authHandler.mockClear();
    mocks.betterAuth.mockReset();
    mocks.betterAuth.mockReturnValue({ handler: mocks.authHandler });
  });

  describe('trust under the Shared Cookie Domain', () => {
    it('answers a preflight from any origin under it without better-auth', async () => {
      const { handler } = authWorker(config);
      const response = await handler(
        fromOrigin('https://deep.preview.example.com', {
          method: 'OPTIONS',
          headers: {
            'Access-Control-Request-Headers': 'content-type',
            'Access-Control-Request-Method': 'GET',
          },
        }),
      );
      expect(response.status).toBe(204);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
        'https://deep.preview.example.com',
      );
      expect(response.headers.get('Access-Control-Allow-Credentials')).toBe(
        'true',
      );
      expect(response.headers.get('Access-Control-Allow-Headers')).toBe(
        'content-type',
      );
      expect(mocks.authHandler).not.toHaveBeenCalled();
    });

    it('trusts the bare domain and keeps Vary on normal responses', async () => {
      const { handler } = authWorker(config);
      const response = await handler(fromOrigin('https://example.com'));
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
        'https://example.com',
      );
      expect(response.headers.get('Vary')).toContain('Accept-Encoding');
      expect(response.headers.get('Vary')).toContain('Origin');
    });

    it('does not trust any other origin', async () => {
      const { handler } = authWorker(config);
      for (const origin of [
        'https://app.example.com.attacker.test',
        'https://notexample.com',
        'http://app.example.com',
        'null',
      ]) {
        const response = await handler(fromOrigin(origin));
        expect(
          response.headers.has('Access-Control-Allow-Origin'),
          origin,
        ).toBe(false);
        expect(response.headers.get('Vary'), origin).toContain('Origin');
        const preflight = await handler(
          fromOrigin(origin, { method: 'OPTIONS' }),
        );
        expect(preflight.status, origin).toBe(403);
      }
    });

    it('trusts plaintext origins only when the worker itself is plaintext', async () => {
      const { handler } = authWorker({
        ...config,
        url: 'http://auth.localhost:8787',
        cookieDomain: 'localhost',
      });
      const response = await handler(
        new Request('http://auth.localhost:8787/api/auth/get-session', {
          headers: { Origin: 'http://app.localhost:3000' },
        }),
      );
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
        'http://app.localhost:3000',
      );
    });

    it('hands better-auth the same rule and a cross-subdomain cookie', () => {
      authWorker(config);
      expect(options().trustedOrigins).toEqual([
        'https://auth.example.com',
        'https://example.com',
        'https://*.example.com',
      ]);
      expect(options().advanced.crossSubDomainCookies).toEqual({
        enabled: true,
        domain: 'example.com',
      });
    });
  });

  it('keeps auth state only in the Primary Database, a Cookie Cache of five minutes, and no rate limit', () => {
    authWorker(config);
    expect(options().rateLimit).toEqual({ enabled: false });
    expect(options().session.cookieCache).toEqual({
      enabled: true,
      maxAge: 300,
    });
    expect(options().database).toBe(config.database);
    expect(options()).not.toHaveProperty('secondaryStorage');
    expect(options().session.storeSessionInDatabase).toBe(true);
    expect(options().verification.storeInDatabase).toBe(true);
  });

  it('always installs Admin, Bearer, Device Login, and multi-session; Dash only with a key', () => {
    authWorker(config);
    expect(pluginIds(0)).toEqual([
      'admin',
      'bearer',
      'device-authorization',
      'multi-session',
      'kestack-notes',
    ]);
    authWorker({ ...config, dashApiKey: '  dash-key  ' });
    expect(pluginIds(1)).toEqual([
      'admin',
      'bearer',
      'device-authorization',
      'multi-session',
      'kestack-notes',
      'dash',
    ]);
    expect(
      options(1).plugins.find((plugin: { id: string }) => plugin.id === 'dash')
        .options.apiKey,
    ).toBe('dash-key');
    authWorker({ ...config, dashApiKey: '   ' });
    expect(pluginIds(2)).not.toContain('dash');
  });

  it('turns the Authorization Server Role on with an API to share', () => {
    authWorker({ ...config, thirdPartyApis: ['https://api.example.com'] });
    expect(pluginIds()).toEqual(
      expect.arrayContaining(['jwt', 'oauth-provider', 'cimd']),
    );
    const provider = options().plugins.find(
      (plugin: { id: string }) => plugin.id === 'oauth-provider',
    );
    expect(provider.options).toMatchObject({
      allowDynamicClientRegistration: false,
      accessTokenExpiresIn: 600,
      grantTypes: ['authorization_code', 'refresh_token'],
    });
  });

  it('gives the multi-session plugin the Account limit, 5 unless given', () => {
    const limitWith = (maxAccounts?: number) => {
      makeAuthWorker({ ...config, signIn: { ...config.signIn, maxAccounts } });
      return mocks.betterAuth.mock.lastCall?.[0].plugins.find(
        (plugin: { id: string }) => plugin.id === 'multi-session',
      ).options.maximumSessions;
    };
    expect(limitWith()).toBe(5);
    expect(limitWith(3)).toBe(3);
  });

  describe('the User Admission Policy', () => {
    const validate = () => options().user.validateUserInfo;

    const google = { method: 'oauth', oauth: { providerId: 'google' } };

    it('admits on true and refuses on false, and is absent unless configured', async () => {
      const admit = vi.fn(({ email }: { email: string }) =>
        email.endsWith('@example.com'),
      );
      authWorker({ ...config, signIn: { ...config.signIn, admit } });
      expect(
        await validate()({
          user: { email: 'ada@example.com', name: 'Ada' },
          source: google,
        }),
      ).toBeUndefined();
      expect(admit).toHaveBeenCalledWith({
        email: 'ada@example.com',
        name: 'Ada',
      });
      expect(
        await validate()({
          user: { email: 'eve@evil.com', name: 'Eve' },
          source: google,
        }),
      ).toMatchObject({ error: 'not_admitted' });
      authWorker(config);
      expect(options(1).user).toBeUndefined();
    });
  });

  it('refuses a config that cannot work, naming what is wrong', () => {
    for (const [overrides, message] of [
      [{ cookieDomain: '' }, /cookieDomain/],
      [{ cookieDomain: 'https://example.com' }, /cookieDomain/],
      [{ cookieDomain: '.other.com' }, /not under cookieDomain/],
      [{ url: 'auth.example.com' }, /url must be an absolute URL/],
      [{ brand: { name: ' ' } }, /brand.name/],
      [{ signIn: { ...config.signIn, maxAccounts: 0 } }, /maxAccounts/],
      [{ signIn: { ...config.signIn, maxAccounts: 1.5 } }, /maxAccounts/],
      [{ thirdPartyApis: ['not a url'] }, /absolute URL/],
      [{ apps: { 'Acme CLI': App.Cli({ name: 'Acme' }) } }, /app id/],
      [{ apps: { acme: App.Cli({ name: ' ' }) } }, /needs a name/],
      [
        {
          apps: {
            phone: App.Native({ name: 'A', scheme: 'app.acme', origins: [] }),
            desktop: App.Native({ name: 'B', scheme: 'app.acme', origins: [] }),
          },
        },
        /two apps/,
      ],
    ] as const)
      expect(
        () => authWorker({ ...config, ...(overrides as object) }),
        JSON.stringify(overrides),
      ).toThrow(message);
  });
});
