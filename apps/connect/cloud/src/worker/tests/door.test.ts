import { Schema } from 'effect';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  DoorSession,
  FORWARD_HEADER,
  SESSION_PATH,
  TIDY_PATH,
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

  it('tells its page whose account it runs in, with the same Computers as /computers, never kept', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) =>
      m.Report(reportOf('f1', { name: 'Desk', kind: 'linux' })),
    );
    await as(ada, (m) => m.Report(reportOf('f2')));
    await as(ada, (m) => m.TurnOff({ id: 'f2', plugin: 'todos' }));
    const response = await ask(ada, SESSION_PATH);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(
      Schema.decodeUnknownSync(DoorSession)(await response.json()),
    ).toEqual({
      account: ada.id,
      computers: [{ id: 'f1', name: 'Desk', online: true, kind: 'linux' }],
    });
    const bob = await signInWithTodos('bob');
    expect(await (await ask(bob, SESSION_PATH)).json()).toEqual({
      account: bob.id,
      computers: [],
    });
    expect((await ask(null, SESSION_PATH)).status).toBe(401);
  });

  it('serves its Tidy page to anyone, framed only by the Hub, and only to read', async () => {
    const page = await ask(null, TIDY_PATH);
    expect(page.status).toBe(200);
    expect(page.headers.get('content-security-policy')).toBe(
      'frame-ancestors https://connect.kishore.test',
    );
    expect(page.headers.get('cache-control')).toBe('no-store');
    expect(await page.text()).toContain(
      'const HUB = "https://connect.kishore.test";',
    );
    expect(
      (await ask(null, TIDY_PATH, { method: 'POST', body: '' })).status,
    ).toBe(405);
    expect(tunnels).toHaveLength(0);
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

const HUB = 'https://connect.kishore.test';

const tidyPage = async () => {
  const html = await (await ask(null, TIDY_PATH)).text();
  const script = /<script type="module">([\s\S]*?)<\/script>/.exec(html)![1]!;
  expect(script).toContain("import('/ui/ui.mjs')");
  const posted: Array<{ answer: unknown; to: string }> = [];
  const parent = {
    postMessage: (answer: unknown, to: string) => posted.push({ answer, to }),
  };
  let listener: ((event: unknown) => Promise<void>) | null = null;
  const loaded: Array<string> = [];
  let plugin: { tidy?: (plan: unknown) => Promise<void> } = {};
  new Function(
    'parent',
    'addEventListener',
    'removeEventListener',
    'load',
    script.replace("import('/ui/ui.mjs')", "load('/ui/ui.mjs')"),
  )(
    parent,
    (_: string, each: typeof listener) => {
      listener = each;
    },
    (_: string, each: typeof listener) => {
      if (listener === each) listener = null;
    },
    async (path: string) => {
      loaded.push(path);
      return { default: plugin };
    },
  );
  return {
    posted,
    loaded,
    parent,
    uses: (next: typeof plugin) => {
      plugin = next;
    },
    send: (data: unknown, origin = HUB, source: unknown = parent) =>
      listener === null
        ? Promise.resolve()
        : listener({ data, origin, source }),
    listening: () => listener !== null,
  };
};

describe('the Tidy page', () => {
  it("says it is ready to the Hub, hands one plan from the Hub to the Plugin's tidy, and says it tidied", async () => {
    const page = await tidyPage();
    expect(page.posted).toEqual([{ answer: { _tag: 'TidyReady' }, to: HUB }]);
    const plans: Array<unknown> = [];
    page.uses({ tidy: async (plan) => void plans.push(plan) });
    await page.send({ _tag: 'Accounts', keep: ['ada'] }, 'https://evil.test');
    await page.send({ _tag: 'Accounts', keep: ['ada'] }, HUB, {});
    expect(page.loaded).toEqual([]);
    await page.send({ _tag: 'Computers', account: 'ada', keep: ['c1'] });
    expect(plans).toEqual([
      { _tag: 'Computers', account: 'ada', keep: ['c1'] },
    ]);
    expect(page.loaded).toEqual(['/ui/ui.mjs']);
    expect(page.posted.at(-1)).toEqual({ answer: { _tag: 'Tidied' }, to: HUB });
    expect(page.listening()).toBe(false);
  });

  it('says why it failed, and refuses what is not a plan', async () => {
    const failing = await tidyPage();
    failing.uses({
      tidy: async () => {
        throw new Error('disk full');
      },
    });
    await failing.send({ _tag: 'Accounts', keep: [] });
    expect(failing.posted.at(-1)).toEqual({
      answer: { _tag: 'TidyFailed', why: 'disk full' },
      to: HUB,
    });
    const odd = await tidyPage();
    await odd.send({ _tag: 'Drop', ids: ['ada'] });
    expect(odd.loaded).toEqual([]);
    expect(odd.posted.at(-1)).toEqual({
      answer: { _tag: 'TidyFailed', why: 'Not a Tidy plan.' },
      to: HUB,
    });
  });

  it('answers Tidied for a bundle with no tidy, which kept nothing in the tree', async () => {
    const page = await tidyPage();
    await page.send({ _tag: 'Accounts', keep: [] });
    expect(page.posted.at(-1)).toEqual({ answer: { _tag: 'Tidied' }, to: HUB });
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
    addEventListener: (name: string, handler: (event: unknown) => void) =>
      handlers.set(name, handler),
  };
  new Function('self', 'caches', 'fetch', script)(
    self,
    { open: async () => cache },
    async (request: { url: string }) => {
      const answer = answers.get(new URL(request.url).pathname);
      if (answer === undefined) throw new Error(`no answer for ${request.url}`);
      if (answer instanceof Error) throw answer;
      return answer.clone();
    },
  );
  return {
    stored,
    get: async (path: string, mode = 'cors') => {
      let answered: Promise<Response> | null = null;
      handlers.get('fetch')!({
        request: { method: 'GET', url: `${PAGE}${path}`, mode },
        respondWith: (response: Promise<Response>) => {
          answered = response;
        },
      });
      return answered === null ? null : await (answered as Promise<Response>);
    },
  };
};

const problemOf = (status: number, error: string) =>
  Response.json({ error }, { status });

describe("the Plugin door's service worker", () => {
  it('keeps the UI it last fetched, and serves it when the door answers 5xx', async () => {
    const answers = new Map<string, Response | Error>([
      ['/ui/ui.mjs', new Response('bundle v1')],
      ['/', new Response('shell')],
    ]);
    const sw = await serviceWorker(answers);
    expect(await (await sw.get('/ui/ui.mjs'))!.text()).toBe('bundle v1');
    expect(await (await sw.get('/', 'navigate'))!.text()).toBe('shell');
    for (const [status, error] of [
      [503, 'NoComputerOnline'],
      [503, 'ComputerOffline'],
      [502, 'ComputerUnreachable'],
    ] as const) {
      answers.set('/ui/ui.mjs', problemOf(status, error));
      expect(await (await sw.get('/ui/ui.mjs'))!.text()).toBe('bundle v1');
    }
    answers.set('/', problemOf(503, 'SignInUnavailable'));
    expect(await (await sw.get('/', 'navigate'))!.text()).toBe('shell');
    answers.set('/ui/ui.mjs', new Error('offline'));
    expect(await (await sw.get('/ui/ui.mjs'))!.text()).toBe('bundle v1');
  });

  it('passes a 5xx through when it kept nothing, and a 404 always', async () => {
    const answers = new Map<string, Response | Error>([
      ['/ui/ui.css', problemOf(503, 'NoComputerOnline')],
    ]);
    const sw = await serviceWorker(answers);
    expect((await sw.get('/ui/ui.css'))!.status).toBe(503);
    answers.set('/ui/ui.css', new Response('css'));
    await sw.get('/ui/ui.css');
    answers.set('/ui/ui.css', problemOf(404, 'NotFound'));
    expect((await sw.get('/ui/ui.css'))!.status).toBe(404);
  });

  it("serves the kept bundle on 401, so a Tidy page still tidies once every account signed out, but never the page's sign-in", async () => {
    const answers = new Map<string, Response | Error>([
      ['/ui/ui.mjs', new Response('bundle v1')],
      ['/', new Response('shell')],
    ]);
    const sw = await serviceWorker(answers);
    await sw.get('/ui/ui.mjs');
    await sw.get('/', 'navigate');
    answers.set('/ui/ui.mjs', problemOf(401, 'SignedOut'));
    expect(await (await sw.get('/ui/ui.mjs'))!.text()).toBe('bundle v1');
    answers.set('/', problemOf(401, 'SignedOut'));
    expect((await sw.get('/', 'navigate'))!.status).toBe(401);
  });

  it('leaves /connect/ to the network, so a Tidy page is never kept as the page', async () => {
    const sw = await serviceWorker(new Map());
    expect(await sw.get(TIDY_PATH, 'navigate')).toBeNull();
    expect(await sw.get(SESSION_PATH)).toBeNull();
    expect(await sw.get('/computers')).toBeNull();
    expect(sw.stored.size).toBe(0);
  });
});
