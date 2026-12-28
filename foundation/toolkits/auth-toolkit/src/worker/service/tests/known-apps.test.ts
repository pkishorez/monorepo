import { afterEach, describe, expect, it, vi } from 'vitest';
import { memory } from '../database/memory.js';
import { notesIn } from '../shared/index.js';
import {
  cookies,
  fromPages,
  get,
  makeWith,
  post,
  postAsProgram,
  signIn,
  type Worker,
} from './fixture.js';

const make = makeWith(memory);

const body = async <T>(response: Response) => (await response.json()) as T;

const ada = async () => {
  const worker = make();
  const { user, active, account } = await signIn(worker, 'ada@example.com');
  return { worker, user, cookie: cookies(active, account) };
};

const deviceLogin = async (
  worker: Worker,
  cookie: string,
  userId: string,
  note?: string,
) => {
  const code = await body<{ device_code: string; user_code: string }>(
    await postAsProgram(worker, '/device/code', { client_id: 'acme-cli' }),
  );
  const answered = await post(
    worker,
    '/device/answer',
    { userCode: code.user_code, userId, approve: true, note },
    fromPages(cookie),
  );
  expect(answered.status).toBe(200);
  const { access_token } = await body<{ access_token: string }>(
    await postAsProgram(
      worker,
      '/device/token',
      {
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
        device_code: code.device_code,
        client_id: 'acme-cli',
      },
      { 'user-agent': 'acme-cli/1.0 (laptop)' },
    ),
  );
  return access_token;
};

interface SignIn {
  id: string;
  name: string;
  app: { id: string; name: string; kind: string } | null;
  note: string | null;
  current: boolean;
}

const signInsOf = async (worker: Worker, cookie: string) =>
  (
    await body<{ signIns: SignIn[] }>(
      await get(worker, '/sign-ins', { cookie }),
    )
  ).signIns;

afterEach(() => vi.useRealTimers());

describe('a known app', () => {
  it('is the only one that can start or finish a Device Login', async () => {
    const worker = make();
    for (const [path, more] of [
      ['/device/code', {}],
      [
        '/device/token',
        {
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
          device_code: 'any',
        },
      ],
    ] as const) {
      const refused = await postAsProgram(worker, path, {
        client_id: 'evil-cli',
        ...more,
      });
      expect(refused.status).toBe(400);
      expect(await refused.json()).toMatchObject({ error: 'invalid_client' });
    }
  });

  it('is kept on its Sign-in, where a backend learns it and the app cannot change it', async () => {
    const { worker, user, cookie } = await ada();
    const token = await deviceLogin(worker, cookie, user.id);
    const authorization = `Bearer ${token}`;
    const session = async () =>
      (
        await body<{ session: { app: string | null } }>(
          await get(worker, '/get-session', { authorization }),
        )
      ).session;
    expect((await session()).app).toBe('acme-cli');
    await postAsProgram(
      worker,
      '/update-session',
      { app: 'other' },
      { authorization },
    );
    expect((await session()).app).toBe('acme-cli');
  });

  it('never gets a cookie for its token, however old the Sign-in', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { worker, user, cookie } = await ada();
    const token = await deviceLogin(worker, cookie, user.id);
    vi.setSystemTime(Date.now() + 3 * 24 * 60 * 60_000);
    const answer = await get(worker, '/get-session', {
      authorization: `Bearer ${token}`,
    });
    expect(await answer.json()).toMatchObject({
      session: { app: 'acme-cli' },
    });
    expect(answer.headers.getSetCookie()).toEqual([]);
  });

  it('is named on the Home Page; a browser, and a Sign-in from before, have none', async () => {
    const { worker, user, cookie } = await ada();
    await deviceLogin(worker, cookie, user.id);
    await signIn(worker, 'ada@example.com', 'acme-cli/0.9 (old-box)');
    const signIns = await signInsOf(worker, cookie);
    expect(
      Object.fromEntries(signIns.map(({ name, app }) => [name, app])),
    ).toEqual({
      'Chrome on macOS': null,
      'acme-cli on laptop': { id: 'acme-cli', name: 'Acme CLI', kind: 'cli' },
      'acme-cli on old-box': null,
    });
  });
});

describe('a note on a Sign-in', () => {
  it('is written while approving, and is on the Sign-in the program gets', async () => {
    const { worker, user, cookie } = await ada();
    await deviceLogin(worker, cookie, user.id, 'Work laptop');
    await deviceLogin(worker, cookie, user.id);
    const notes = (await signInsOf(worker, cookie))
      .filter(({ app }) => app)
      .map(({ note }) => note);
    expect(notes.sort()).toEqual(['Work laptop', null]);
  });

  it('never reaches the Sign-in of another person who had the same code', async () => {
    const { worker, user } = await ada();
    const mary = await signIn(worker, 'mary@example.com');
    const program = await signIn(worker, 'ada@example.com', 'acme-cli/1 (box)');
    const { adapter } = await worker.auth.$context;
    const notes = notesIn(adapter);
    await notes.write(user.id, { codeHash: 'one-code' }, 'Of Ada');
    await notes.write(mary.user.id, { codeHash: 'one-code' }, 'Of Mary');
    await notes.giveToSignIn('one-code', program.session);
    expect([...(await notes.readAll(user.id)).values()]).toEqual([]);
    expect([...(await notes.readAll(mary.user.id)).values()]).toEqual([]);
  });

  it('is changed and taken away later, and goes with the Sign-in', async () => {
    const { worker, user, cookie } = await ada();
    await deviceLogin(worker, cookie, user.id);
    const [cli] = (await signInsOf(worker, cookie)).filter(({ app }) => app);
    const write = (note: string) =>
      post(
        worker,
        '/sign-ins/note',
        { id: cli!.id, userId: user.id, note },
        fromPages(cookie),
      );
    const noted = async () =>
      (await signInsOf(worker, cookie)).find(({ id }) => id === cli!.id)?.note;
    await write('Loft');
    expect(await noted()).toBe('Loft');
    await write(' ');
    expect(await noted()).toBeNull();
    await write('Loft');
    await post(
      worker,
      '/sign-ins/revoke',
      { id: cli!.id, userId: user.id },
      fromPages(cookie),
    );
    const { adapter } = await worker.auth.$context;
    expect(await adapter.findMany({ model: 'note' })).toEqual([]);
  });

  it('is never told to a program, and is refused when too long or not yours', async () => {
    const { worker, user, cookie } = await ada();
    const token = await deviceLogin(worker, cookie, user.id, 'Secret place');
    const seen = await get(worker, '/get-session', {
      authorization: `Bearer ${token}`,
    });
    expect(await seen.text()).not.toContain('Secret place');
    const mary = await signIn(worker, 'mary@example.com');
    const [own] = await signInsOf(worker, cookie);
    for (const [payload, status] of [
      [{ id: own!.id, userId: user.id, note: 'x'.repeat(81) }, 400],
      [{ id: mary.session.id, userId: user.id, note: 'Hers' }, 404],
    ] as const) {
      const response = await post(
        worker,
        '/sign-ins/note',
        payload,
        fromPages(cookie),
      );
      expect(response.status).toBe(status);
    }
  });
});
