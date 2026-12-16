import { CLI_CONTRACTS } from '@kestack/connect-cloud-contract/update';
import { Effect } from 'effect';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { ONLINE_WITHIN } from '@kestack/connect-cloud-contract/heartbeat';
import {
  FORWARD_HEADER,
  pluginComputerPath,
  verifyForward,
} from '@kestack/connect-cloud-contract/forward';
import { cloudTable, storeOver } from '../../db/index.js';
import { forwarderOver } from '../../services/index.js';
import { forwardOver } from '../forward.js';
import {
  answering,
  as,
  cloudAs,
  driver,
  now,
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

const ask = (
  user: User | null,
  path: string,
  init: RequestInit & { readonly origin?: string | null } = {},
) => {
  const { origin = HUB, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (user !== null) headers.set('cookie', user.cookie);
  if (origin !== null) headers.set('origin', origin);
  return cloudAs(user)(new Request(`${HUB}${path}`, { ...rest, headers }));
};

const call = (computer: string, rest: string) =>
  pluginComputerPath('todos', computer, rest);

describe('a Plugin’s call, forwarded on the Hub’s origin', () => {
  it('forwards a call to the Computer, signed with its Computer Key, without the cookie, keeping no cookie it sets', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('d1')));
    const response = await ask(ada, `${call('d1', '/rpc')}?x=1`, {
      method: 'POST',
      headers: { 'content-type': 'application/ndjson' },
      body: '{"call":1}\n',
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('from d1.tunnel.test');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('x-from')).toBe('computer');
    const [sent] = tunnels;
    expect(sent!.url).toBe('https://d1.tunnel.test/plugins/todos/rpc?x=1');
    expect(sent!.request.headers.get('cookie')).toBeNull();
    expect(await sent!.request.text()).toBe('{"call":1}\n');
    const forward = {
      method: 'POST',
      plugin: 'todos',
      computer: 'd1',
      path: '/plugins/todos/rpc?x=1',
    };
    const signature = sent!.request.headers.get(FORWARD_HEADER);
    expect(await verifyForward('key-d1', forward, signature, Date.now())).toBe(
      true,
    );
    expect(
      await verifyForward('key-other', forward, signature, Date.now()),
    ).toBe(false);
  });

  it('forwards the path an Effect RPC client sends, with its trailing slash, as the Computer knows it', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('slash')));
    await ask(ada, call('slash', '/rpc/'), { method: 'POST', body: '' });
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://slash.tunnel.test/plugins/todos/rpc',
    ]);
  });

  it('takes calls only from the Hub: its own origin or the Hub on the phone, and reads with no origin from no other site', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('d2')));
    for (const origin of [ELSEWHERE, 'https://todos-plugin.kishore.test']) {
      const refused = await ask(ada, call('d2', '/rpc'), {
        method: 'POST',
        origin,
        body: '',
      });
      expect(refused.status).toBe(403);
      expect(await refused.json()).toMatchObject({ error: 'NotTheHub' });
    }
    expect(
      (await ask(ada, call('d2', '/rpc'), { method: 'POST', origin: null }))
        .status,
    ).toBe(403);
    expect(
      (
        await ask(ada, call('d2', '/files/a.mp4'), {
          origin: null,
          headers: { 'sec-fetch-site': 'cross-site' },
        })
      ).status,
    ).toBe(403);
    expect(
      (await ask(ada, call('d2', '/files/a.mp4'), { origin: null })).status,
    ).toBe(200);
    expect(tunnels).toHaveLength(1);
  });

  it('refuses a path that leaves its Plugin or its Computer, and calls nothing', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('e1')));
    for (const path of [
      '/p/todos/c/e1/files/..%2f..%2fdb.sqlite',
      '/p/todos/c/e1/a%2fb',
      '/p/todos/c/e1//rpc',
      '/p/todos/c/e%2f1/rpc',
      '/p/Todos/c/e1/rpc',
      '/p/connect/c/e1/live',
      '/p/todos/e1/rpc',
      '/p/todos',
    ]) {
      const refused = await ask(ada, path, { method: 'POST', body: '' });
      expect([path, refused.status]).toEqual([path, 404]);
    }
    expect(tunnels).toHaveLength(0);
  });

  it('refuses the signed out 401, a Computer not yours 404, a Plugin off there 404, and one offline 503', async () => {
    const ada = await signInWithTodos('ada');
    const bob = await signInWithTodos('bob');
    await runningAll(bob, (m) => m.Report(reportOf('bobs')));
    await runningAll(ada, (m) => m.Report(reportOf('d4')));
    await runningAll(ada, (m) => m.Report(reportOf('d5')));
    const post = { method: 'POST', body: '' };
    const out = await ask(null, call('d4', '/rpc'), post);
    expect(out.status).toBe(401);
    expect(await out.json()).toMatchObject({ error: 'SignedOut' });
    const notYours = await ask(ada, call('bobs', '/rpc'), post);
    expect(notYours.status).toBe(404);
    expect(await notYours.json()).toMatchObject({ error: 'ComputerNotFound' });
    await as(ada, (m) => m.TurnOff({ id: 'd4', plugin: 'todos' }));
    tunnels.length = 0;
    expect(
      await (await ask(ada, call('d4', '/rpc'), post)).json(),
    ).toMatchObject({ error: 'PluginNotOn' });
    setNow(Date.now() + ONLINE_WITHIN);
    const offline = await ask(ada, call('d5', '/rpc'), post);
    expect(offline.status).toBe(503);
    expect(await offline.json()).toMatchObject({ error: 'ComputerOffline' });
    expect(tunnels).toHaveLength(0);
  });

  it('refuses a call mayCall says no to, before it looks for the Computer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('m1')));
    const asked: Array<unknown> = [];
    const store = storeOver(
      SQLite.bind(cloudTable, { database: driver, mode: 'persistent' }).layer,
    );
    const forward = forwardOver({
      store,
      whoIs: async () => ada.principal,
      forwarder: forwarderOver({
        fetch: async (input) => {
          asked.push(input);
          return new Response('called');
        },
        now: () => now,
        newest: { releases: [], contracts: CLI_CONTRACTS, cli: null },
      }),
      mayCall: (caller, target) => {
        asked.push({ caller, target });
        return false;
      },
    });
    const refused = await forward.answer(
      new Request(`${HUB}${call('m1', '/rpc')}`, {
        method: 'POST',
        headers: { origin: HUB },
        body: '',
      }),
      { plugin: 'todos', computer: 'm1', rest: '/rpc' },
    );
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ error: 'NotAllowed' });
    expect(asked).toEqual([
      {
        caller: { _tag: 'You' },
        target: { plugin: 'todos', door: 'rpc', computer: 'm1' },
      },
    ]);
    const allowed = forwardOver({
      store,
      whoIs: async () => ada.principal,
      forwarder: forwarderOver({
        fetch: async () => new Response('called'),
        now: () => now,
        newest: { releases: [], contracts: CLI_CONTRACTS, cli: null },
      }),
      mayCall: () => true,
    });
    expect(
      await Effect.runPromise(
        Effect.map(
          allowed.toComputer(new Request(`${HUB}/files/a`), {
            user: ada.id,
            plugin: 'todos',
            computer: 'm1',
            rest: '/files/a',
          }),
          ({ status }) => status,
        ),
      ),
    ).toBe(200);
  });

  it('reads a File with its range, and passes back the part the Computer gives', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('f1')));
    answering.set(
      'f1.tunnel.test',
      async (request) =>
        new Response('0123456789'.slice(2, 5), {
          status: 206,
          headers: {
            'content-range': 'bytes 2-4/10',
            'accept-ranges': 'bytes',
            'x-range-asked': request.headers.get('range') ?? '',
          },
        }),
    );
    const part = await ask(ada, call('f1', '/files/clips/a b.mp4'), {
      origin: null,
      headers: { range: 'bytes=2-4', 'if-range': '"v1"', cookie: 'other=1' },
    });
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe('bytes 2-4/10');
    expect(part.headers.get('x-range-asked')).toBe('bytes=2-4');
    expect(await part.text()).toBe('234');
  });

  it('lets nothing a Computer answers run on the Hub’s origin: no page, no script, no headers that reach the origin', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('x1')));
    answering.set(
      'x1.tunnel.test',
      async () =>
        new Response('<script>steal(document.cookie)</script>', {
          headers: {
            'content-type': 'text/html; charset=utf-8',
            'content-security-policy': "script-src 'unsafe-inline'",
            'content-disposition': 'inline',
            'clear-site-data': '"cookies"',
            'service-worker-allowed': '/',
            link: '</p/todos/x.css>; rel=preload',
            refresh: '0; url=/',
            'x-from': 'computer',
          },
        }),
    );
    for (const path of ['/rpc', '/files/page.html', '/ui/index.html']) {
      const answer = await ask(ada, call('x1', path), { origin: null });
      expect([path, Object.fromEntries(answer.headers)]).toMatchObject([
        path,
        {
          'content-type': 'text/html; charset=utf-8',
          'content-security-policy': "sandbox; default-src 'none'",
          'x-content-type-options': 'nosniff',
          'content-disposition': 'attachment',
          'x-from': 'computer',
        },
      ]);
      for (const name of [
        'clear-site-data',
        'service-worker-allowed',
        'link',
        'refresh',
        'set-cookie',
      ])
        expect([path, name, answer.headers.get(name)]).toEqual([
          path,
          name,
          null,
        ]);
    }
  });

  it('shows a picture, a clip or a sound in place, part by part, but never runs it as a page', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('x2')));
    let type = '';
    answering.set(
      'x2.tunnel.test',
      async () =>
        new Response('234', {
          status: 206,
          headers: { 'content-type': type, 'content-range': 'bytes 2-4/10' },
        }),
    );
    for (const media of [
      'image/png',
      'image/jpeg',
      'image/webp',
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'Audio/Ogg; codecs=opus',
    ]) {
      type = media;
      const part = await ask(ada, call('x2', '/files/a'), {
        origin: null,
        headers: { range: 'bytes=2-4' },
      });
      expect([media, part.status, await part.text()]).toEqual([
        media,
        206,
        '234',
      ]);
      expect(part.headers.get('content-disposition')).toBeNull();
      expect(part.headers.get('content-security-policy')).toBe(
        "sandbox; default-src 'none'",
      );
      expect(part.headers.get('x-content-type-options')).toBe('nosniff');
    }
    for (const media of [
      'image/svg+xml',
      'application/pdf',
      'text/plain',
      'application/xhtml+xml',
      '',
    ]) {
      type = media;
      const part = await ask(ada, call('x2', '/files/a'), { origin: null });
      expect([media, part.headers.get('content-disposition')]).toEqual([
        media,
        'attachment',
      ]);
    }
  });

  it('refuses with 409 a frame’s call for an account the browser is no longer signed in as, unless it is signed with a bearer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('a1')));
    tunnels.length = 0;
    const post = (expected: string, bearer = false) =>
      cloudAs(ada)(
        new Request(`${HUB}${call('a1', '/rpc')}`, {
          method: 'POST',
          body: '',
          headers: {
            origin: HUB,
            'expect-user': expected,
            ...(bearer
              ? { authorization: ada.bearer }
              : { cookie: ada.cookie }),
          },
        }),
      );
    const switched = await post('bob-0');
    expect(switched.status).toBe(409);
    expect(await switched.json()).toMatchObject({ error: 'AccountChanged' });
    expect(tunnels).toHaveLength(0);
    expect((await post(ada.id)).status).toBe(200);
    expect((await post('bob-0', true)).status).toBe(200);
  });

  it('streams an answer through as it comes, and stops the Computer’s stream when the Hub stops reading', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('s1')));
    let cancelled: unknown = null;
    let pulls = 0;
    answering.set(
      's1.tunnel.test',
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            pull: (controller) => {
              pulls += 1;
              controller.enqueue(new TextEncoder().encode(`line ${pulls}\n`));
            },
            cancel: (reason) => {
              cancelled = reason ?? 'cancelled';
            },
          }),
          { headers: { 'content-type': 'application/x-ndjson' } },
        ),
    );
    const streamed = await ask(ada, call('s1', '/rpc'), {
      method: 'POST',
      body: '{"stream":1}\n',
    });
    expect(streamed.status).toBe(200);
    expect(streamed.headers.get('content-type')).toBe('application/x-ndjson');
    const reader = streamed.body!.getReader();
    const first = await reader.read();
    expect(new TextDecoder().decode(first.value)).toBe('line 1\n');
    await reader.cancel('closed');
    expect(cancelled).toBe('closed');
  });

  it('asks a Computer to restart the Plugin, and says when its Connect is too old to', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('r1')));
    const restart = () => ask(ada, call('r1', '/restart'), { method: 'POST' });
    tunnels.length = 0;
    expect((await restart()).status).toBe(200);
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://r1.tunnel.test/plugins/todos/restart',
    ]);
    answering.set(
      'r1.tunnel.test',
      async () => new Response('Not signed', { status: 401 }),
    );
    const old = await restart();
    expect(old.status).toBe(409);
    expect(await old.json()).toMatchObject({
      error: 'ComputerTooOld',
      why: 'Update Connect on laptop to reload from here.',
    });
  });

  it('follows a Computer for a Plugin, and says when its Connect is too old to', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l1')));
    tunnels.length = 0;
    const live = { method: 'POST' };
    expect((await ask(ada, call('l1', '/live'), live)).status).toBe(200);
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://l1.tunnel.test/plugins/todos/live',
    ]);
    answering.set(
      'l1.tunnel.test',
      async () => new Response('Not signed', { status: 401 }),
    );
    expect((await ask(ada, call('l1', '/live'), live)).status).toBe(409);
  });

  it('answers 502 when the Tunnel does not answer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('down1')));
    const response = await ask(ada, call('down1', '/rpc'), {
      method: 'POST',
      body: '',
    });
    expect(response.status).toBe(502);
  });

  it('serves no Plugin page, door or manifest of its own any more', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('g1')));
    const hub: Array<string> = [];
    for (const [url, path] of [
      ['https://todos-plugin.kishore.test', '/c/g1/rpc'],
      ['https://todos-plugin.kishore.test', '/'],
      [HUB, '/connect/tidy'],
      [HUB, '/connect/manifest.webmanifest'],
    ] as const)
      await cloudAs(ada)(
        new Request(`${url}${path}`, { headers: { cookie: ada.cookie } }),
        async (request) => {
          hub.push(new URL(request.url).pathname);
          return new Response('the Hub');
        },
      );
    expect(hub).toEqual([
      '/c/g1/rpc',
      '/',
      '/connect/tidy',
      '/connect/manifest.webmanifest',
    ]);
    expect(tunnels).toHaveLength(0);
  });
});

describe('the Hub following a Computer', () => {
  it("follows every app on a Computer for the Hub, its User's only", async () => {
    const ada = await signInWithTodos('ada');
    const bob = await signInWithTodos('bob');
    await runningAll(ada, (m) => m.Report(reportOf('h1')));
    tunnels.length = 0;
    const follow = (user: User | null, origin: string | null = HUB) =>
      ask(user, '/rpc/live/h1', { method: 'POST', origin });
    expect((await follow(ada)).status).toBe(200);
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://h1.tunnel.test/plugins/connect/live',
    ]);
    expect(
      await verifyForward(
        'key-h1',
        {
          method: 'POST',
          plugin: 'connect',
          computer: 'h1',
          path: '/plugins/connect/live',
        },
        tunnels[0]!.request.headers.get(FORWARD_HEADER),
        Date.now(),
      ),
    ).toBe(true);
    expect((await follow(null)).status).toBe(401);
    expect((await follow(bob)).status).toBe(404);
    expect((await follow(ada, ELSEWHERE)).status).toBe(403);
    expect((await follow(ada, null)).status).toBe(403);
    setNow(Date.now() + ONLINE_WITHIN);
    expect((await follow(ada)).status).toBe(503);
    expect(tunnels).toHaveLength(1);
  });
});
