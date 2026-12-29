import { memory } from '../database/memory.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { baseURL, get, makeWith, postAsProgram, signIn } from './fixture.js';

const make = makeWith(memory);

const DEVICE_CODE_GRANT = 'urn:ietf:params:oauth:grant-type:device_code';

describe('Device Login', () => {
  afterEach(() => vi.useRealTimers());

  it('issues a Session token once a signed-in User approves the code', async () => {
    const worker = make();
    const { user, token } = await signIn(worker, 'ada@example.com');
    const bearer = { authorization: `Bearer ${token}` };
    const asked = await postAsProgram(worker, '/device/code', {
      client_id: 'demo',
    });
    expect(asked.status).toBe(200);
    const code = (await asked.json()) as {
      device_code: string;
      user_code: string;
      verification_uri: string;
      verification_uri_complete: string;
      interval: number;
    };
    expect(code.verification_uri).toBe(`${baseURL}/device`);
    expect(code.verification_uri_complete).toBe(
      `${baseURL}/device?user_code=${code.user_code}`,
    );
    expect(code.interval).toBeGreaterThan(0);

    const poll = () =>
      postAsProgram(
        worker,
        '/device/token',
        {
          grant_type: DEVICE_CODE_GRANT,
          device_code: code.device_code,
          client_id: 'demo',
        },
        { 'user-agent': 'demo/1.2.0 (laptop)' },
      );
    expect(await (await poll()).json()).toMatchObject({
      error: 'authorization_pending',
    });
    expect(await (await poll()).json()).toMatchObject({ error: 'slow_down' });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 10_000);

    const pending = await get(
      worker,
      `/device?user_code=${code.user_code}`,
      bearer,
    );
    expect(await pending.json()).toMatchObject({
      status: 'pending',
      client_id: 'demo',
    });
    const anonymous = await postAsProgram(worker, '/device/approve', {
      userCode: code.user_code,
    });
    expect(anonymous.status).toBe(401);
    const approved = await postAsProgram(
      worker,
      '/device/approve',
      { userCode: code.user_code },
      bearer,
    );
    expect(approved.status).toBe(200);
    const lookUp = async () =>
      (
        (await (
          await get(worker, `/device?user_code=${code.user_code}`, bearer)
        ).json()) as { status?: string }
      ).status;
    expect(await lookUp()).toBe('approved');

    const issued = (await (await poll()).json()) as {
      access_token: string;
      token_type: string;
    };
    expect(issued.token_type).toBe('Bearer');
    expect(await lookUp()).not.toBe('approved');

    const me = await get(worker, '/get-session', {
      authorization: `Bearer ${issued.access_token}`,
    });
    expect(await me.json()).toMatchObject({ user: { id: user.id } });
    const sessions = await get(worker, '/list-sessions', {
      authorization: `Bearer ${issued.access_token}`,
    });
    expect(await sessions.json()).toContainEqual(
      expect.objectContaining({ userAgent: 'demo/1.2.0 (laptop)' }),
    );
    const out = await postAsProgram(
      worker,
      '/sign-out',
      {},
      { authorization: `Bearer ${issued.access_token}` },
    );
    expect(out.status).toBe(200);
    const after = await get(worker, '/get-session', {
      authorization: `Bearer ${issued.access_token}`,
    });
    expect(await after.json()).toBeNull();
  });

  it('reports a denied code to the program', async () => {
    const worker = make();
    const { token } = await signIn(worker, 'ada@example.com');
    const bearer = { authorization: `Bearer ${token}` };
    const code = (await (
      await postAsProgram(worker, '/device/code', { client_id: 'demo' })
    ).json()) as { device_code: string; user_code: string };
    await get(worker, `/device?user_code=${code.user_code}`, bearer);
    await postAsProgram(
      worker,
      '/device/deny',
      { userCode: code.user_code },
      bearer,
    );
    const denied = await postAsProgram(worker, '/device/token', {
      grant_type: DEVICE_CODE_GRANT,
      device_code: code.device_code,
      client_id: 'demo',
    });
    expect(await denied.json()).toMatchObject({ error: 'access_denied' });
  });
});
