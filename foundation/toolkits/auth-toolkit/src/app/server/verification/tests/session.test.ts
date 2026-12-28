import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  createAuthClient: vi.fn(),
}));

vi.mock('better-auth/client', () => ({
  createAuthClient: mocks.createAuthClient,
}));

import { verifySignIn } from '../session.js';

describe('verifySignIn', () => {
  beforeEach(() => {
    mocks.getSession.mockReset();
    mocks.createAuthClient.mockReset();
    mocks.createAuthClient.mockReturnValue({ getSession: mocks.getSession });
    mocks.getSession.mockResolvedValue({
      data: { session: { id: 's1' }, user: { id: 'u1' } },
    });
  });

  it('forwards the cookie and x-forwarded-* headers to the Auth Worker', async () => {
    const request = new Request('https://api.example.com/whoami', {
      headers: {
        cookie: 'session=abc',
        'x-forwarded-for': '203.0.113.1',
        'x-forwarded-proto': 'https',
        'x-not-forwarded': 'should-be-dropped',
      },
    });

    await verifySignIn('https://auth.example.com', request);

    const [{ fetchOptions }] = mocks.getSession.mock.calls[0]!;
    expect(fetchOptions.headers).toEqual({
      cookie: 'session=abc',
      'x-forwarded-for': '203.0.113.1',
      'x-forwarded-proto': 'https',
    });
  });

  it('asks over the service binding it is given', async () => {
    const service = {
      fetch: vi.fn(async function (this: unknown) {
        return Response.json(this === service);
      }),
    };
    await verifySignIn(
      'https://auth.example.com',
      new Request('https://api.example.com/whoami', {
        headers: { cookie: 'session=abc' },
      }),
      service,
    );
    const [{ fetchOptions }] = mocks.getSession.mock.calls[0]!;
    const answer = await fetchOptions.customFetchImpl(
      'https://auth.example.com',
    );
    expect(await answer.json()).toBe(true);
  });

  it('forwards a Device Login token instead of the cookie and reports no refreshed cookies', async () => {
    mocks.getSession.mockImplementation(
      async ({ fetchOptions }: { fetchOptions: { onSuccess: Function } }) => {
        fetchOptions.onSuccess({
          response: new Response(null, {
            headers: { 'set-cookie': 'better-auth.session_token=x' },
          }),
        });
        return { data: { session: { id: 's1' }, user: { id: 'u1' } } };
      },
    );
    const request = new Request('https://api.example.com/whoami', {
      headers: {
        authorization: 'Bearer opaque',
        cookie: 'session=abc',
        'x-forwarded-for': '203.0.113.1',
      },
    });

    const verified = await verifySignIn('https://auth.example.com', request);

    const [{ fetchOptions }] = mocks.getSession.mock.calls[0]!;
    expect(fetchOptions.headers).toEqual({
      authorization: 'Bearer opaque',
      'x-forwarded-for': '203.0.113.1',
    });
    expect(verified?.refreshedCookies).toEqual([]);
  });

  it('never falls back to the cookie when a call carries an empty token', async () => {
    const verified = await verifySignIn(
      'https://auth.example.com',
      new Request('https://api.example.com/whoami', {
        headers: { authorization: '', cookie: 'session=abc' },
      }),
    );
    expect(verified).toBeNull();
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it('throws when the Auth Worker responds with an error status', async () => {
    mocks.getSession.mockResolvedValueOnce({
      data: null,
      error: { status: 503, statusText: 'Service Unavailable' },
    });

    await expect(
      verifySignIn(
        'https://auth.example.com',
        new Request('https://api.example.com/whoami', {
          headers: { cookie: 'session=abc' },
        }),
      ),
    ).rejects.toThrow(/status 503/);
  });

  it('returns null when the Auth Worker reports no session', async () => {
    mocks.getSession.mockResolvedValueOnce({ data: null });

    const verified = await verifySignIn(
      'https://auth.example.com',
      new Request('https://api.example.com/whoami', {
        headers: { cookie: 'session=abc' },
      }),
    );

    expect(verified).toBeNull();
  });

  it('returns refreshed cookies as separate Set-Cookie values', async () => {
    mocks.getSession.mockImplementationOnce(({ fetchOptions }) => {
      const headers = new Headers();
      headers.append('set-cookie', 'session=refreshed; Path=/; HttpOnly');
      headers.append('set-cookie', 'session_cache=chunk; Path=/; HttpOnly');
      fetchOptions.onSuccess({ response: new Response(null, { headers }) });

      return Promise.resolve({
        data: { session: { id: 's1' }, user: { id: 'u1' } },
      });
    });

    const verified = await verifySignIn(
      'https://auth.example.com',
      new Request('https://api.example.com/whoami', {
        headers: { cookie: 'session=abc' },
      }),
    );

    expect(verified?.refreshedCookies).toEqual([
      'session=refreshed; Path=/; HttpOnly',
      'session_cache=chunk; Path=/; HttpOnly',
    ]);
  });
});
