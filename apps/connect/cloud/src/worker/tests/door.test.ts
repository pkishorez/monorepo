import { Schema } from 'effect';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ONLINE_WITHIN } from '@kestack/connect-protocol/heartbeat';
import {
  DoorSession,
  FORWARD_HEADER,
  SESSION_PATH,
  UI_VERSION_HEADER,
  verifyForward,
} from '@kestack/connect-protocol/forward';
import type { ReleaseList } from '@kestack/connect-protocol/releases';
import { Computer } from '@kestack/connect-plugin/ui';
import { themeScript } from '@kestack/web-platform/theme/script';
import { serveOver } from '../index.js';
import { CODE_STORE } from '../door/code.js';
import { ALONE, SERVED_NOW, UNNAMED, VERSION_WATCH } from '../door/shell.js';
import {
  answering,
  as,
  cloudAs,
  driver,
  MIN_CLI,
  official,
  ORIGINS,
  reportOf,
  runningAll,
  setNow,
  setUp,
  signIn,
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

const RELEASES: ReleaseList = [
  {
    name: 'notes',
    title: 'Notes',
    about: 'Things to remember.',
    note: 'Sorts by date.',
    builtAt: 1_700_000_000_000,
    from: {
      _tag: 'Archive',
      url: '/releases/notes-bbbbbbbbbbbb.tgz',
      hash: 'b'.repeat(64),
    },
  },
  {
    name: 'todos',
    title: 'To-dos',
    about: 'Things to do.',
    note: 'Keeps what is done.',
    builtAt: 1_700_000_000_000,
    from: {
      _tag: 'Archive',
      url: '/releases/todos-cccccccccccc.tgz',
      hash: 'c'.repeat(64),
    },
  },
  {
    name: 'folder',
    title: 'Folder',
    about: 'Built on this machine.',
    note: 'Built from this folder as you change it.',
    builtAt: null,
    from: { _tag: 'Folder', path: '/repo/apps/connect/plugins/folder' },
  },
];

const released = async (user: User, plugin: string) => {
  const answer = await cloudAs(user, { minCli: MIN_CLI, releases: RELEASES })(
    new Request(`https://${plugin}-plugin.kishore.test${SESSION_PATH}`, {
      headers: { cookie: user.cookie },
    }),
  );
  return Schema.decodeUnknownSync(DoorSession)(await answer.json());
};

describe("a Plugin's door", () => {
  it('forwards a call to the Computer, signed with its Computer Key, without the cookie, keeping no cookie it sets', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('d1')));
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
    await runningAll(ada, (m) => m.Report(reportOf('slash')));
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
    await runningAll(ada, (m) => m.Report(reportOf('d2')));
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
    await runningAll(ada, (m) => m.Report(reportOf('d3')));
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
    await runningAll(bob, (m) => m.Report(reportOf('bobs')));
    await runningAll(ada, (m) => m.Report(reportOf('d4')));
    await runningAll(ada, (m) => m.Report(reportOf('d5')));
    const notYours = await ask(ada, '/c/bobs/rpc', {
      method: 'POST',
      origin: DOOR,
      body: '',
    });
    expect(notYours.status).toBe(404);
    expect(await notYours.json()).toMatchObject({ error: 'ComputerNotFound' });
    await as(ada, (m) => m.TurnOff({ id: 'd4', plugin: 'todos' }));
    tunnels.length = 0;
    expect(
      await (
        await ask(ada, '/c/d4/rpc', { method: 'POST', origin: DOOR, body: '' })
      ).json(),
    ).toMatchObject({ error: 'PluginNotOn' });
    setNow(Date.now() + ONLINE_WITHIN);
    const offline = await ask(ada, '/c/d5/rpc', {
      method: 'POST',
      origin: DOOR,
      body: '',
    });
    expect(offline.status).toBe(503);
    expect(await offline.json()).toMatchObject({ error: 'ComputerOffline' });
    expect(tunnels).toHaveLength(0);
  });

  it('asks a Computer to restart the Plugin, and says when its Connect is too old to', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('r1')));
    const restart = () =>
      ask(ada, '/c/r1/restart', { method: 'POST', origin: DOOR });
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
    answering.delete('r1.tunnel.test');
    expect(old.status).toBe(409);
    expect(await old.json()).toMatchObject({
      error: 'ComputerTooOld',
      why: 'Update Connect on laptop to reload from here.',
    });
  });

  it('follows a Computer for its page, and says when its Connect is too old to', async () => {
    const LIVE = { method: 'POST', origin: DOOR };
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l1')));
    tunnels.length = 0;
    expect((await ask(ada, '/c/l1/live', LIVE)).status).toBe(200);
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://l1.tunnel.test/plugins/todos/live',
    ]);
    expect((await ask(null, '/c/l1/live', LIVE)).status).toBe(401);
    expect(
      (
        await ask(ada, '/c/l1/live', {
          method: 'POST',
          origin: 'https://notes-plugin.kishore.test',
        })
      ).status,
    ).toBe(403);
    answering.set(
      'l1.tunnel.test',
      async () => new Response('Not signed', { status: 401 }),
    );
    const old = await ask(ada, '/c/l1/live', LIVE);
    answering.delete('l1.tunnel.test');
    expect(old.status).toBe(409);
  });

  it("follows every app on a Computer for the Hub, its User's only", async () => {
    const ada = await signInWithTodos('ada');
    const bob = await signInWithTodos('bob');
    await runningAll(ada, (m) => m.Report(reportOf('h1')));
    tunnels.length = 0;
    const HUB = 'https://connect.kishore.test';
    const follow = (user: User | null, origin: string | null = HUB) =>
      ask(user, '/rpc/live/h1', {
        method: 'POST',
        host: HUB,
        ...(origin === null ? {} : { origin }),
      });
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
    expect((await follow(ada, DOOR)).status).toBe(403);
    expect((await follow(ada, null)).status).toBe(403);
    setNow(Date.now() + ONLINE_WITHIN);
    expect((await follow(ada)).status).toBe(503);
    expect(tunnels).toHaveLength(1);
  });

  it('serves its UI from the next Computer when the newest does not answer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(
        reportOf('down-new', { versions: { todos: '2.0.0' }, name: 'new' }),
      ),
    );
    await runningAll(ada, (m) =>
      m.Report(reportOf('old', { versions: { todos: '1.0.0' }, name: 'old' })),
    );
    const file = await ask(ada, '/ui/ui.mjs');
    expect(file.status).toBe(200);
    expect(await file.text()).toBe('from old.tunnel.test');
    expect(file.headers.get(UI_VERSION_HEADER)).toBe('1.0.0');
  });

  it('answers 502 when the Tunnel does not answer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('down1')));
    const response = await ask(ada, '/c/down1/rpc', {
      method: 'POST',
      origin: DOOR,
      body: '',
    });
    expect(response.status).toBe(502);
  });

  it("lists the User's Computers the Plugin is on, with the Version each runs and its Status, as the kit reads them", async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(
        reportOf('e1', {
          name: 'Desk',
          kind: 'linux',
          versions: { todos: '0.1.0' },
        }),
      ),
    );
    await runningAll(ada, (m) => m.Report(reportOf('e2')));
    await as(ada, (m) => m.TurnOff({ id: 'e2', plugin: 'todos' }));
    const listed = await (await ask(ada, '/computers')).json();
    expect(Schema.decodeUnknownSync(Schema.Array(Computer))(listed)).toEqual([
      {
        id: 'e1',
        name: 'Desk',
        online: true,
        kind: 'linux',
        version: '0.1.0',
        status: { _tag: 'Starting', line: null },
      },
    ]);
  });

  it('tells its page whose account it runs in, with the same Computers as /computers, never kept', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(reportOf('f1', { name: 'Desk', kind: 'linux' })),
    );
    await runningAll(ada, (m) => m.Report(reportOf('f2')));
    await as(ada, (m) => m.TurnOff({ id: 'f2', plugin: 'todos' }));
    const response = await ask(ada, SESSION_PATH);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(
      Schema.decodeUnknownSync(DoorSession)(await response.json()),
    ).toEqual({
      account: ada.id,
      computers: [
        {
          id: 'f1',
          name: 'Desk',
          online: true,
          kind: 'linux',
          version: null,
          status: null,
        },
      ],
      ui: null,
      release: null,
    });
    const bob = await signInWithTodos('bob');
    expect(await (await ask(bob, SESSION_PATH)).json()).toEqual({
      account: bob.id,
      computers: [],
      ui: null,
      release: null,
    });
    expect((await ask(null, SESSION_PATH)).status).toBe(401);
  });

  it('tells the page of an official app its newest release, and names none the list does not have or that is built from a folder', async () => {
    const ada = signIn('ada');
    await official(ada, 'notes');
    await official(ada, 'ghost');
    await official(ada, 'folder');
    await runningAll(ada, (m) =>
      m.Report(reportOf('rel1', { versions: { notes: 'aaaaaaaaaaaa' } })),
    );
    const notes = await released(ada, 'notes');
    expect(notes.release).toEqual({
      version: 'bbbbbbbbbbbb',
      note: 'Sorts by date.',
      builtAt: 1_700_000_000_000,
    });
    expect(notes.computers.map(({ version }) => version)).toEqual([
      'aaaaaaaaaaaa',
    ]);
    expect((await released(ada, 'ghost')).release).toBeNull();
    expect((await released(ada, 'folder')).release).toBeNull();
  });

  it('names no release for an app that is not official, a local one or one added by its address', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) =>
      m.AddPlugin({ source: './plugins/local-notes', computer: null }),
    );
    await runningAll(ada, (m) => m.Report(reportOf('rel2')));
    expect((await released(ada, 'local-notes')).release).toBeNull();
    expect((await released(ada, 'todos')).release).toBeNull();
    const old = await (await ask(ada, SESSION_PATH)).json();
    expect(old).toMatchObject({ account: ada.id, release: null });
  });

  it('serves its page from Cloud, and its UI files from the online Computer with the newest Version', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(
        reportOf('u1', { versions: { todos: '1.2.0' }, ready: ['todos'] }),
      ),
    );
    await runningAll(ada, (m) =>
      m.Report(
        reportOf('u2', { versions: { todos: '1.10.0' }, ready: ['todos'] }),
      ),
    );
    await runningAll(ada, (m) =>
      m.Report(reportOf('u3', { versions: { todos: '2.0.0' } })),
    );
    const page = await ask(ada, '/');
    expect(page.status).toBe(200);
    expect(page.headers.get('content-security-policy')).toBe(
      "frame-ancestors 'self' https://connect.kishore.test",
    );
    const html = await page.text();
    expect(html).toContain('/ui/sw.js');
    expect(html).toContain('const HUB = "https://connect.kishore.test";');
    expect(html).toContain(
      "parent.postMessage({ _tag: 'FrameConnect' }, HUB, [channel.port2])",
    );
    const theme = themeScript({ defaultTheme: 'dark' });
    expect(html).toContain(theme);
    expect(html.indexOf(theme)).toBeLessThan(html.indexOf('/ui/ui.mjs'));
    const ui = await ask(ada, '/ui/ui.mjs');
    expect(await ui.text()).toBe('from u2.tunnel.test');
    expect(ui.headers.get(UI_VERSION_HEADER)).toBe('1.10.0');
    expect(tunnels[0]!.url).toBe(
      'https://u2.tunnel.test/plugins/todos/ui/ui.mjs',
    );
    const session = (await (await ask(ada, SESSION_PATH)).json()) as {
      ui: string;
    };
    expect(session.ui).toBe('1.10.0');
    const worker = await ask(null, '/ui/sw.js');
    expect(worker.headers.get('service-worker-allowed')).toBe('/');
  });

  it('lets the iOS app keep its page and assets itself, since iOS allows one app only three service workers', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(
        reportOf('i1', { versions: { todos: '1.2.0' }, ready: ['todos'] }),
      ),
    );
    const webView =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
    const keptFor = async (agent: string, path: string) =>
      (await ask(ada, path, { headers: { 'user-agent': agent } })).headers.get(
        'cache-control',
      ) ?? '';
    for (const path of ['/', '/ui/assets/icon.svg']) {
      expect(await keptFor(webView, path)).toBe(
        'private, max-age=0, stale-while-revalidate=31536000',
      );
      expect(
        await keptFor(`${webView} Version/26.0 Safari/604.1`, path),
      ).not.toContain('max-age');
    }
    expect(await keptFor(webView, SESSION_PATH)).toBe('no-store');
    expect(await keptFor(webView, '/ui/ui.mjs')).not.toContain('max-age');
  });

  it('answers 503 for its UI files when no Computer that runs it is online', async () => {
    const ada = await signInWithTodos('ada');
    const ui = await ask(ada, '/ui/ui.css');
    expect(ui.status).toBe(503);
    expect(await ui.json()).toMatchObject({ error: 'NoComputerOnline' });
  });

  it("is served only on its own stage's hosts", async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('s1')));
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

describe('what a page opened on its own shows', () => {
  const opened = () => {
    const shown: Array<unknown> = [];
    let late = () => {};
    const alone = (
      new Function(`${ALONE}\nreturn aloneOver;`)() as (page: object) => {
        ready: () => void;
        failed: (why: string) => void;
      }
    )({
      title: 'Library',
      after: (_: number, then: () => void) => (late = then),
      show: (each: unknown) => shown.push(each),
      hide: () => shown.push(null),
    });
    return { shown, alone, late: () => late() };
  };

  it('says it is opening only when that takes a while, then gets out of the way', () => {
    const page = opened();
    expect(page.shown).toEqual([]);
    page.late();
    expect(page.shown).toEqual([
      { title: 'Opening Library…', text: '', again: false },
    ]);
    page.alone.ready();
    expect(page.shown.at(-1)).toBeNull();
  });

  it('says why it did not open, with a way to try again, never a blank page', () => {
    const page = opened();
    page.alone.failed('No Computer is online.');
    page.late();
    expect(page.shown).toEqual([
      {
        title: 'Library didn’t open',
        text: 'No Computer is online.',
        again: true,
      },
    ]);
  });
});

const device = () => {
  const stored = new Map<string, Response>();
  return {
    open: async () => ({
      put: async (key: string, response: Response) => {
        stored.set(key, response);
      },
      match: async (key: string) => stored.get(key)?.clone(),
    }),
  };
};

const filed = (path: string, version: string | null) =>
  new Response(`${path} é ${version}`, {
    headers: version === null ? {} : { [UI_VERSION_HEADER]: version },
  });

interface AppCode {
  readonly version: string | null;
  readonly script: Blob;
  readonly styles: Blob;
}

interface CodeStore {
  readonly kept: () => Promise<AppCode | null>;
  readonly any: () => Promise<AppCode>;
  readonly of: (version: string) => Promise<AppCode>;
}

const codeOn = (
  storage: ReturnType<typeof device>,
  fetched: (path: string) => Promise<Response>,
): CodeStore =>
  new Function(`${CODE_STORE}\nreturn codeOver;`)()({
    open: () => storage.open(),
    fetch: fetched,
  });

describe("an app's code on this device", () => {
  it('is fetched once, whole, and opens from here after that', async () => {
    const storage = device();
    const asked: Array<string> = [];
    const online = async (path: string) => {
      asked.push(path);
      return filed(path, '1.0.0');
    };
    const first = await codeOn(storage, online).any();
    expect(first.version).toBe('1.0.0');
    expect(asked).toEqual(['/ui/ui.mjs', '/ui/ui.css']);
    const again = await codeOn(storage, async () => {
      throw new Error('offline');
    }).any();
    expect(again.version).toBe('1.0.0');
    expect(await again.script.text()).toBe('/ui/ui.mjs é 1.0.0');
    expect(again.script.type).toBe('text/javascript');
    expect(await again.styles.text()).toBe('/ui/ui.css é 1.0.0');
    expect(again.styles.type).toBe('text/css');
  });

  it('changes to another Version only once all of it is here', async () => {
    const storage = device();
    await codeOn(storage, async (path) => filed(path, '1.0.0')).any();
    const half = codeOn(storage, async (path) => {
      if (path.endsWith('.css')) throw new Error('the line dropped');
      return filed(path, '1.1.0');
    });
    await expect(half.of('1.1.0')).rejects.toThrow('the line dropped');
    expect((await half.any()).version).toBe('1.0.0');
    const mixed = codeOn(storage, async (path) =>
      filed(path, path.endsWith('.css') ? '1.0.0' : '1.1.0'),
    );
    await expect(mixed.of('1.1.0')).rejects.toThrow('updating');
    expect((await mixed.any()).version).toBe('1.0.0');
    const whole = codeOn(storage, async (path) => filed(path, '1.1.0'));
    expect((await whole.of('1.1.0')).version).toBe('1.1.0');
    expect((await whole.kept())?.version).toBe('1.1.0');
  });

  it('still runs where nothing can be kept, and says why it can’t be fetched', async () => {
    const broken = { open: async () => Promise.reject(new Error('private')) };
    const online = codeOn(broken as never, async (path) =>
      filed(path, '1.0.0'),
    );
    expect((await online.any()).version).toBe('1.0.0');
    expect(await online.kept()).toBeNull();
    const down = codeOn(device(), async () =>
      Response.json(
        { error: 'NoComputerOnline', why: 'No Computer is online.' },
        { status: 503 },
      ),
    );
    await expect(down.any()).rejects.toThrow('No Computer is online.');
  });

  it('is run but not kept when it names no Version', async () => {
    const storage = device();
    const code = codeOn(storage, async (path) => filed(path, null));
    expect((await code.any()).version).toBeNull();
    expect(await code.kept()).toBeNull();
  });
});

const PAGE = DOOR;

const serviceWorker = async (answers: Map<string, Response | Error>) => {
  const script = await (await ask(null, '/ui/sw.js')).text();
  const stored = new Map<string, Response>();
  const cache = {
    put: async (key: string, response: Response) => {
      stored.set(key, response);
    },
    match: async (key: string) => stored.get(key)?.clone(),
  };
  const handlers = new Map<string, (event: unknown) => void>();
  const self = {
    location: new URL(PAGE),
    skipWaiting: async () => {},
    addEventListener: (name: string, handler: (event: unknown) => void) =>
      handlers.set(name, handler),
  };
  new Function('self', 'caches', 'fetch', script)(
    self,
    { open: async () => cache },
    async (request: string | { url: string }) => {
      const url =
        typeof request === 'string' ? `${PAGE}${request}` : request.url;
      const answer = answers.get(new URL(url).pathname);
      if (answer === undefined) throw new Error(`no answer for ${url}`);
      if (answer instanceof Error) throw answer;
      const copy = answer.clone();
      if (answer.redirected)
        Object.defineProperty(copy, 'redirected', { value: true });
      return copy;
    },
  );
  return {
    stored,
    install: async () => {
      let done: Promise<unknown> = Promise.resolve();
      handlers.get('install')!({
        waitUntil: (work: Promise<unknown>) => {
          done = work;
        },
      });
      await done;
    },
    get: async (path: string, mode = 'cors', cache = 'default') => {
      let answered: Promise<Response> | null = null;
      handlers.get('fetch')!({
        request: { method: 'GET', url: `${PAGE}${path}`, mode, cache },
        respondWith: (response: Promise<Response>) => {
          answered = response;
        },
      });
      return answered === null ? null : await (answered as Promise<Response>);
    },
  };
};

const html = (body: string) =>
  new Response(body, {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });

const problemOf = (status: number, error: string) =>
  Response.json({ error }, { status });

describe("the Plugin door's service worker", () => {
  it('serves the page and the assets it last fetched when the door is down, and passes the rest through', async () => {
    const answers = new Map<string, Response | Error>([
      ['/ui/assets/icon.svg', new Response('icon v1')],
      ['/', html('shell')],
    ]);
    const sw = await serviceWorker(answers);
    await sw.get('/ui/assets/icon.svg');
    await sw.get('/', 'navigate');
    for (const answer of [
      problemOf(503, 'NoComputerOnline'),
      problemOf(502, 'ComputerUnreachable'),
      problemOf(401, 'SignedOut'),
      new Error('offline'),
    ]) {
      answers.set('/ui/assets/icon.svg', answer);
      expect(await (await sw.get('/ui/assets/icon.svg'))!.text()).toBe(
        'icon v1',
      );
    }
    answers.set('/ui/assets/icon.svg', problemOf(404, 'NotFound'));
    expect((await sw.get('/ui/assets/icon.svg'))!.status).toBe(404);
    answers.set('/', problemOf(503, 'SignInUnavailable'));
    expect(await (await sw.get('/', 'navigate'))!.text()).toBe('shell');
    answers.set('/', problemOf(401, 'SignedOut'));
    expect((await sw.get('/', 'navigate'))!.status).toBe(401);
  });

  it("leaves the app's code and /connect/ to the page", async () => {
    const sw = await serviceWorker(new Map());
    for (const path of ['/ui/ui.mjs', '/ui/ui.css', SESSION_PATH, '/computers'])
      expect(await sw.get(path)).toBeNull();
    expect(sw.stored.size).toBe(0);
  });
});

describe('the Plugin door, offline', () => {
  it('opens its kept page for any navigation the network cannot answer, and keeps only the page at /', async () => {
    const answers = new Map<string, Response | Error>([
      ['/', html('shell')],
      ['/somewhere', html('not the page')],
      ['/ui/ui.mjs', new Response('bundle v1')],
    ]);
    const sw = await serviceWorker(answers);
    await sw.get('/', 'navigate');
    await sw.get('/somewhere', 'navigate');
    await sw.get('/ui/ui.mjs', 'navigate');
    expect([...sw.stored.keys()]).toEqual(['/']);
    for (const path of ['/', '/somewhere', '/?add=x'])
      answers.set(new URL(`${PAGE}${path}`).pathname, new Error('offline'));
    expect(await (await sw.get('/', 'navigate'))!.text()).toBe('shell');
    expect(await (await sw.get('/somewhere', 'navigate'))!.text()).toBe(
      'shell',
    );
  });

  it('keeps the page as it installs, so the first visit already opens offline', async () => {
    const answers = new Map<string, Response | Error>([['/', html('shell')]]);
    const sw = await serviceWorker(answers);
    await sw.install();
    expect([...sw.stored.keys()]).toEqual(['/']);
    answers.set('/', new Error('offline'));
    expect(await (await sw.get('/', 'navigate'))!.text()).toBe('shell');
  });

  it('keeps no page while signed out: the sign-in redirect is not the page', async () => {
    const redirected = html('Connect sign-in');
    Object.defineProperty(redirected, 'redirected', { value: true });
    const sw = await serviceWorker(new Map([['/', redirected]]));
    await sw.install();
    expect(sw.stored.size).toBe(0);
  });
});

interface Manifest {
  readonly name: string;
  readonly icons: ReadonlyArray<{
    readonly src: string;
    readonly sizes: string;
    readonly purpose: string;
  }>;
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const sizeOf = (png: Uint8Array) => {
  const view = new DataView(png.buffer, png.byteOffset);
  return [view.getUint32(16), view.getUint32(20)];
};

describe("the Plugin door's install", () => {
  it('links a manifest, an Apple icon and the Home Screen tags from its page', async () => {
    const ada = await signInWithTodos('ada');
    const html = await (await ask(ada, '/')).text();
    expect(html).toContain(
      '<link rel="manifest" href="/connect/manifest.webmanifest" crossorigin="use-credentials">',
    );
    expect(html).toContain(
      '<link rel="apple-touch-icon" href="/connect/apple-touch-icon.png">',
    );
    expect(html).toContain(
      '<meta name="apple-mobile-web-app-capable" content="yes">',
    );
    expect(html).toContain(
      '<meta name="apple-mobile-web-app-title" content="Todos">',
    );
    expect(html).toContain('<meta name="theme-color" content="#0a0a0a">');
  });

  it('serves its manifest to anyone, standalone at /, titled by the Plugin', async () => {
    const answer = await ask(null, '/connect/manifest.webmanifest');
    expect(answer.status).toBe(200);
    expect(answer.headers.get('content-type')).toBe(
      'application/manifest+json',
    );
    const manifest = (await answer.json()) as Manifest;
    expect(manifest).toMatchObject({
      id: '/',
      name: 'Todos',
      short_name: 'Todos',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      theme_color: '#0a0a0a',
      background_color: '#0a0a0a',
    });
    expect(
      manifest.icons.map((each) => `${each.src} ${each.sizes} ${each.purpose}`),
    ).toEqual([
      '/connect/icon.svg any any',
      '/connect/icon-192.png 192x192 any',
      '/connect/icon-512.png 512x512 any',
      '/connect/icon-maskable-512.png 512x512 maskable',
      '/connect/apple-touch-icon.png 180x180 maskable',
    ]);
    expect(tunnels).toHaveLength(0);
  });

  it('titles the manifest as its Computers do, for one signed in', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(reportOf('m1', { titles: { todos: 'To-dos' } })),
    );
    const manifest = (await (
      await ask(ada, '/connect/manifest.webmanifest')
    ).json()) as Manifest;
    expect(manifest.name).toBe('To-dos');
  });

  it('serves its manifest and icons even while the sign-in service is down', async () => {
    const serve = serveOver({
      guard: (() => {
        throw new Error('unused');
      }) as never,
      whoIs: () => Promise.reject(new Error('down')),
      authInfo: { url: 'https://auth.test' },
      origins: ORIGINS,
      driver,
      stage: null,
      linkKey: 'link-key',
    });
    const get = (path: string) => serve(new Request(`${DOOR}${path}`));
    expect((await get('/')).status).toBe(503);
    expect(
      ((await (await get('/connect/manifest.webmanifest')).json()) as Manifest)
        .name,
    ).toBe('Todos');
    expect((await get('/connect/icon-192.png')).status).toBe(200);
  });

  it('draws its icons itself, for anyone, as PNGs of the sizes the manifest names and an SVG', async () => {
    for (const [path, size] of [
      ['/connect/icon-192.png', 192],
      ['/connect/icon-512.png', 512],
      ['/connect/icon-maskable-512.png', 512],
      ['/connect/apple-touch-icon.png', 180],
    ] as const) {
      const answer = await ask(null, path);
      expect(answer.status).toBe(200);
      expect(answer.headers.get('content-type')).toBe('image/png');
      const png = new Uint8Array(await answer.arrayBuffer());
      expect([...png.subarray(0, 8)]).toEqual(PNG);
      expect(sizeOf(png)).toEqual([size, size]);
    }
    const svg = await ask(null, '/connect/icon.svg');
    expect(svg.headers.get('content-type')).toBe('image/svg+xml');
    expect(await svg.text()).toContain('<polyline');
    expect(tunnels).toHaveLength(0);
  });
});

it('takes the Version its kit tells it, and asks the door only for a kit that tells none', async () => {
  const servedNow = new Function(`${SERVED_NOW}\nreturn servedNow;`)() as (
    told: () => string | null,
    ask: () => Promise<string | null>,
  ) => () => Promise<string | null>;
  let asks = 0;
  const ask = async () => {
    asks += 1;
    return '1.0.0';
  };
  expect(await servedNow(() => '2.0.0', ask)()).toBe('2.0.0');
  expect(await servedNow(() => '', ask)()).toBeNull();
  expect(asks).toBe(0);
  expect(await servedNow(() => null, ask)()).toBe('1.0.0');
});

const watcher = (options: {
  readonly loaded: string | null;
  served: string | null | Error;
  online: boolean;
  fetched?: string | null;
  readonly store?: Map<string, string> | null;
}) => {
  const reloads: Array<string> = [];
  const warnings: Array<string> = [];
  const reported: Array<readonly [string, string | null]> = [];
  const kept = options.store === undefined ? new Map() : options.store;
  const check = new Function(`${VERSION_WATCH}; return watchVersion;`)()({
    loaded: async () => options.loaded,
    online: () => options.online,
    served: async () => {
      if (options.served instanceof Error) throw options.served;
      return options.served;
    },
    fetchUi: async (version: string) =>
      (options.fetched === undefined ? version : options.fetched) === version,
    store:
      kept === null
        ? {
            getItem: () => {
              throw new Error('no storage');
            },
            setItem: () => {
              throw new Error('no storage');
            },
          }
        : {
            getItem: (key: string) => kept.get(key) ?? null,
            setItem: (key: string, value: string) => kept.set(key, value),
          },
    reload: () => reloads.push(String(options.served)),
    warn: (why: string) => warnings.push(why),
    report: (state: string, loaded: string | null) =>
      reported.push([state, loaded]),
  }) as () => Promise<string>;
  return { check, reloads, warnings, kept, options, reported };
};

describe("the Plugin page's own reload", () => {
  it('reloads once into the Version the door now serves, after fetching its UI', async () => {
    const page = watcher({ loaded: '1.0.0', served: '1.0.0', online: true });
    expect(await page.check()).toBe('current');
    page.options.served = '1.1.0';
    expect(await page.check()).toBe('reloaded');
    expect(page.reloads).toEqual(['1.1.0']);
    expect(page.reported).toEqual([
      ['current', '1.0.0'],
      ['reloaded', '1.0.0'],
    ]);
  });

  it('never reloads while offline, or while the door cannot say what it serves', async () => {
    const offline = watcher({
      loaded: '1.0.0',
      served: '1.1.0',
      online: false,
    });
    expect(await offline.check()).toBe('offline');
    const unreachable = watcher({
      loaded: '1.0.0',
      served: new Error('Failed to fetch'),
      online: true,
    });
    expect(await unreachable.check()).toBe('unknown');
    const noComputer = watcher({ loaded: '1.0.0', served: null, online: true });
    expect(await noComputer.check()).toBe('unknown');
    const stale = watcher({
      loaded: '1.0.0',
      served: '1.1.0',
      online: true,
      fetched: '1.0.0',
    });
    expect(await stale.check()).toBe('unknown');
    for (const page of [offline, unreachable, noComputer, stale])
      expect(page.reloads).toEqual([]);
  });

  it('reloads only once for a Version: a page that comes back still on the old one keeps running', async () => {
    const store = new Map<string, string>();
    const first = watcher({
      loaded: '1.0.0',
      served: '1.1.0',
      online: true,
      store,
    });
    expect(await first.check()).toBe('reloaded');
    const back = watcher({
      loaded: '1.0.0',
      served: '1.1.0',
      online: true,
      store,
    });
    expect(await back.check()).toBe('stuck');
    expect(await back.check()).toBe('stuck');
    expect(back.reloads).toEqual([]);
    expect(back.warnings).toHaveLength(1);
    back.options.served = '1.2.0';
    expect(await back.check()).toBe('reloaded');
  });

  it('replaces once a kept UI that names no Version, as one kept while its Computer had not said its Version yet', async () => {
    const page = watcher({ loaded: UNNAMED, served: '1.1.0', online: true });
    expect(await page.check()).toBe('reloaded');
    expect(page.reloads).toEqual(['1.1.0']);
  });

  it('takes the first Version the door names when it cannot tell which it loaded, and never reloads without a session store', async () => {
    const unknown = watcher({ loaded: null, served: '1.1.0', online: true });
    expect(await unknown.check()).toBe('current');
    expect(unknown.reloads).toEqual([]);
    expect(unknown.reported).toEqual([['current', '1.1.0']]);
    const noStore = watcher({
      loaded: '1.0.0',
      served: '1.1.0',
      online: true,
      store: null,
    });
    expect(await noStore.check()).toBe('stuck');
    expect(noStore.reloads).toEqual([]);
  });
});
