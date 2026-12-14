import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ONLINE_WITHIN } from '@kestack/connect-cloud-contract/heartbeat';
import {
  FORWARD_HEADER,
  verifyChatCredential,
  verifyForward,
} from '@kestack/connect-cloud-contract/forward';
import {
  answering,
  cloudAs,
  reportOf,
  runningAll,
  setNow,
  setUp,
  signInWithTodos,
  tunnels,
  type User,
} from '../../testing.js';

beforeAll(setUp);

afterEach(() => {
  setNow(Date.now());
  tunnels.length = 0;
  answering.clear();
});

const HUB = 'https://connect.kishore.test';

const ELSEWHERE = 'https://elsewhere.kishore.test';

const line = (
  tag: string,
  payload: Record<string, unknown>,
  headers: ReadonlyArray<readonly [string, string]> = [],
) => JSON.stringify({ _tag: 'Request', id: '1', tag, payload, headers });

const ask = (
  user: User | null,
  path: string,
  body: string,
  origin: string | null = HUB,
) => {
  const headers = new Headers({ 'content-type': 'application/ndjson' });
  if (user !== null) headers.set('cookie', user.cookie);
  if (origin !== null) headers.set('origin', origin);
  return cloudAs(user)(
    new Request(`${HUB}${path}`, { method: 'POST', headers, body }),
  );
};

const sentBody = async () =>
  (await tunnels[0]!.request.text())
    .split('\n')
    .filter((each) => each !== '')
    .map((each) => JSON.parse(each) as { payload: Record<string, unknown> });

const START = {
  plugin: 'todos',
  target: 'g2',
  model: { provider: 'claude', model: 'sonnet' },
  text: 'Hello',
  skill: null,
  credential: 'forged',
};

describe("the Hub reaching a Computer's agents", () => {
  it('forwards an agents call, signed, to the CLI, with or without a trailing slash', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('a1')));
    const call = line('Providers', {});
    expect((await ask(ada, '/rpc/agents/a1', call)).status).toBe(200);
    expect((await ask(ada, '/rpc/agents/a1/', call)).status).toBe(200);
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://a1.tunnel.test/plugins/connect/agents',
      'https://a1.tunnel.test/plugins/connect/agents',
    ]);
    expect(
      await verifyForward(
        'key-a1',
        {
          method: 'POST',
          plugin: 'connect',
          computer: 'a1',
          path: '/plugins/connect/agents',
        },
        tunnels[0]!.request.headers.get(FORWARD_HEADER),
        Date.now(),
      ),
    ).toBe(true);
    expect(await tunnels[0]!.request.text()).toBe(call);
  });

  it('mints a Chat credential into Start, for the Target it names, and drops one sent', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('g1')));
    await runningAll(ada, (m) => m.Report(reportOf('g2')));
    const answer = await ask(ada, '/rpc/chats/g1', line('Start', START));
    expect(answer.status).toBe(200);
    expect(tunnels[0]!.url).toBe(
      'https://g1.tunnel.test/plugins/connect/chats',
    );
    const [sent] = await sentBody();
    const credential = sent!.payload['credential'] as string;
    expect(credential).not.toBe('forged');
    expect(
      await verifyChatCredential('key-g1', credential, Date.now()),
    ).toMatchObject({
      user: ada.id,
      computer: 'g1',
      plugin: 'todos',
      target: 'g2',
    });
  });

  it('takes the Target of a Send or Respond from its header, and passes other calls untouched', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('s1')));
    await runningAll(ada, (m) => m.Report(reportOf('s2')));
    const send = line('Send', { plugin: 'todos', chat: 'c1', text: 'More' }, [
      ['connect-target', 's2'],
    ]);
    const chats = line('Chats', { plugin: 'todos' });
    const ack = JSON.stringify({ _tag: 'Ack', requestId: '1' });
    expect(
      (await ask(ada, '/rpc/chats/s1/', [send, chats, ack].join('\n'))).status,
    ).toBe(200);
    const [sent, listed, acked] = await sentBody();
    expect(
      await verifyChatCredential(
        'key-s1',
        sent!.payload['credential'] as string,
        Date.now(),
      ),
    ).toMatchObject({ target: 's2', computer: 's1' });
    expect(listed!.payload).toEqual({ plugin: 'todos' });
    expect(acked).toEqual({ _tag: 'Ack', requestId: '1' });
  });

  it('refuses a Chat about a Computer not yours, or with no Target', async () => {
    const ada = await signInWithTodos('ada');
    const bob = await signInWithTodos('bob');
    await runningAll(ada, (m) => m.Report(reportOf('t1')));
    await runningAll(bob, (m) => m.Report(reportOf('bobs')));
    const foreign = await ask(
      ada,
      '/rpc/chats/t1',
      line('Start', { ...START, target: 'bobs' }),
    );
    expect(foreign.status).toBe(403);
    expect(await foreign.json()).toMatchObject({ error: 'TargetNotYours' });
    const untargeted = await ask(
      ada,
      '/rpc/chats/t1',
      line('Respond', {
        plugin: 'todos',
        chat: 'c',
        approval: 'a',
        approve: true,
      }),
    );
    expect(untargeted.status).toBe(403);
    expect(tunnels).toHaveLength(0);
  });

  it('says a Computer is offline, too old, or did not answer, and only the Hub may ask', async () => {
    const ada = await signInWithTodos('ada');
    const bob = await signInWithTodos('bob');
    await runningAll(ada, (m) => m.Report(reportOf('o1')));
    const call = line('Providers', {});
    expect((await ask(ada, '/rpc/agents/o1', call, ELSEWHERE)).status).toBe(
      403,
    );
    expect((await ask(ada, '/rpc/agents/o1', call, null)).status).toBe(403);
    expect((await ask(null, '/rpc/agents/o1', call)).status).toBe(401);
    expect((await ask(bob, '/rpc/agents/o1', call)).status).toBe(404);
    answering.set(
      'o1.tunnel.test',
      async () => new Response('Not found', { status: 404 }),
    );
    const old = await ask(ada, '/rpc/agents/o1', call);
    expect(old.status).toBe(409);
    expect(await old.json()).toMatchObject({
      error: 'ComputerTooOld',
      why: 'Update ke-connect on laptop to use agents.',
    });
    answering.set('o1.tunnel.test', async () => {
      throw new Error('no answer');
    });
    expect((await ask(ada, '/rpc/agents/o1', call)).status).toBe(502);
    setNow(Date.now() + ONLINE_WITHIN);
    expect((await ask(ada, '/rpc/agents/o1', call)).status).toBe(503);
  });
});
