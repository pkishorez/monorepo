import { Schema } from 'effect';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  FORWARD_HEADER,
  verifyForward,
} from '@kestack/connect-protocol/forward';
import { Computer } from '@kestack/connect-plugin/ui';
import { themeScript } from '@kestack/web-platform/theme/script';
import {
  as,
  cloudAs,
  reportOf,
  setNow,
  setUp,
  signInWithTodos,
  tunnels,
  type User,
} from './world.js';

beforeAll(setUp);

afterEach(() => {
  setNow(Date.now());
  tunnels.length = 0;
});

const DOOR = 'https://todos-plugin.kishore.test';

const ask = (
  user: User | null,
  path: string,
  init: RequestInit & { readonly origin?: string; readonly host?: string } = {},
) => {
  const { origin, host = DOOR, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (user !== null) headers.set('cookie', user.cookie);
  if (origin !== undefined) headers.set('origin', origin);
  return cloudAs(user)(new Request(`${host}${path}`, { ...rest, headers }));
};

describe("a Plugin's door", () => {
  it('forwards a call to the Computer, signed with its Computer Key, without the cookie, keeping no cookie it sets', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.Report(reportOf('d1')));
    const response = await ask(ada, '/c/d1/rpc?x=1', {
      method: 'POST',
      origin: DOOR,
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
    await as(ada, (m) => m.Report(reportOf('slash')));
    await ask(ada, '/c/slash/rpc/', {
      method: 'POST',
      origin: DOOR,
      body: '',
    });
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://slash.tunnel.test/plugins/todos/rpc',
    ]);
  });

  it("refuses a call from another Plugin's Origin, or a change with no Origin", async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.Report(reportOf('d2')));
    for (const origin of [
      'https://notes-plugin.kishore.test',
      'https://connect.kishore.test',
    ]) {
      const refused = await ask(ada, '/c/d2/rpc', {
        method: 'POST',
        origin,
        body: '',
      });
      expect(refused.status).toBe(403);
      expect(await refused.json()).toMatchObject({ error: 'NotThisPlugin' });
    }
    expect(
      (await ask(ada, '/c/d2/rpc', { method: 'POST', body: '' })).status,
    ).toBe(403);
    expect(
      (
        await ask(ada, '/c/d2/files/a.mp4', {
          origin: 'https://notes-plugin.kishore.test',
        })
      ).status,
    ).toBe(403);
    expect((await ask(ada, '/c/d2/files/a.mp4')).status).toBe(200);
    expect(tunnels).toHaveLength(1);
  });

  it('refuses the signed out: 401 for a call, and the page sends them to sign in and back', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.Report(reportOf('d3')));
    const call = await ask(null, '/c/d3/rpc', {
      method: 'POST',
      origin: DOOR,
      body: '',
    });
    expect(call.status).toBe(401);
    expect(await call.json()).toMatchObject({ error: 'SignedOut' });
    expect((await ask(null, '/computers')).status).toBe(401);
    const page = await ask(null, '/');
    expect(page.status).toBe(302);
    expect(page.headers.get('location')).toBe(
      `https://connect.kishore.test/?back=${encodeURIComponent(`${DOOR}/`)}`,
    );
    expect(tunnels).toHaveLength(0);
  });

  it('refuses a Computer that is not yours 404, and one offline 503', async () => {
    const ada = await signInWithTodos('ada');
    const bob = await signInWithTodos('bob');
    await as(bob, (m) => m.Report(reportOf('bobs')));
    await as(ada, (m) => m.Report(reportOf('d4')));
    const notYours = await ask(ada, '/c/bobs/rpc', {
      method: 'POST',
      origin: DOOR,
      body: '',
    });
    expect(notYours.status).toBe(404);
    expect(await notYours.json()).toMatchObject({ error: 'ComputerNotFound' });
    await as(ada, (m) => m.TurnOff({ id: 'd4', plugin: 'todos' }));
    expect(
      await (
        await ask(ada, '/c/d4/rpc', { method: 'POST', origin: DOOR, body: '' })
      ).json(),
    ).toMatchObject({ error: 'PluginNotOn' });
    await as(ada, (m) => m.Report(reportOf('d5')));
    setNow(Date.now() + 60_000);
    const offline = await ask(ada, '/c/d5/rpc', {
      method: 'POST',
      origin: DOOR,
      body: '',
    });
    expect(offline.status).toBe(503);
    expect(await offline.json()).toMatchObject({ error: 'ComputerOffline' });
    expect(tunnels).toHaveLength(0);
  });

  it('answers 502 when the Tunnel does not answer', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.Report(reportOf('down1')));
    const response = await ask(ada, '/c/down1/rpc', {
      method: 'POST',
      origin: DOOR,
      body: '',
    });
    expect(response.status).toBe(502);
  });

  it("lists the User's Computers the Plugin is on, as the kit reads them", async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) =>
      m.Report(reportOf('e1', { name: 'Desk', kind: 'linux' })),
    );
    await as(ada, (m) => m.Report(reportOf('e2')));
    await as(ada, (m) => m.TurnOff({ id: 'e2', plugin: 'todos' }));
    const listed = await (await ask(ada, '/computers')).json();
    expect(Schema.decodeUnknownSync(Schema.Array(Computer))(listed)).toEqual([
      { id: 'e1', name: 'Desk', online: true, kind: 'linux' },
    ]);
  });

  it('serves its page from Cloud, and its UI files from the online Computer with the newest Version', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) =>
      m.Report(
        reportOf('u1', { versions: { todos: '1.2.0' }, ready: ['todos'] }),
      ),
    );
    await as(ada, (m) =>
      m.Report(
        reportOf('u2', { versions: { todos: '1.10.0' }, ready: ['todos'] }),
      ),
    );
    await as(ada, (m) =>
      m.Report(reportOf('u3', { versions: { todos: '2.0.0' } })),
    );
    const page = await ask(ada, '/');
    expect(page.status).toBe(200);
    expect(page.headers.get('content-security-policy')).toBe(
      "frame-ancestors 'self' https://connect.kishore.test",
    );
    const html = await page.text();
    expect(html).toContain("import('/ui/ui.mjs')");
    expect(html).toContain('/ui/sw.js');
    const theme = themeScript({ defaultTheme: 'dark' });
    expect(html).toContain(theme);
    expect(html.indexOf(theme)).toBeLessThan(html.indexOf('/ui/ui.css'));
    const ui = await ask(ada, '/ui/ui.mjs');
    expect(await ui.text()).toBe('from u2.tunnel.test');
    expect(tunnels[0]!.url).toBe(
      'https://u2.tunnel.test/plugins/todos/ui/ui.mjs',
    );
    const worker = await ask(null, '/ui/sw.js');
    expect(worker.headers.get('service-worker-allowed')).toBe('/');
  });

  it('answers 503 for its UI files when no Computer that runs it is online', async () => {
    const ada = await signInWithTodos('ada');
    const ui = await ask(ada, '/ui/ui.css');
    expect(ui.status).toBe(503);
    expect(await ui.json()).toMatchObject({ error: 'NoComputerOnline' });
  });

  it("is served only on its own stage's hosts", async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.Report(reportOf('s1')));
    const elsewhere = await ask(ada, '/computers', {
      host: 'https://todos-plugin-pr7.kishore.test',
    });
    expect(elsewhere.status).toBe(404);
    const outside = await ask(ada, '/computers', {
      host: 'https://todos-plugin.elsewhere.test',
    });
    expect(outside.status).toBe(404);
  });
});
