import { Effect, Schema, Stream } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import {
  type Bundle,
  FORWARD_HEADER,
  verifyForward,
} from '@kestack/connect-cloud-contract/forward';
import { HUB_PATH } from '@kestack/connect-cloud-contract/hub';
import {
  HUB_LIVE_PATH,
  liveLine,
  type LivePlugins,
} from '@kestack/connect-cloud-contract/live';
import {
  answering,
  as,
  CLOUD,
  cloudAs,
  now as cloudNow,
  reportOf,
  runningAll,
  setUp,
  signIn,
  signInWithTodos,
  type User,
} from '@kestack/connect-cloud/testing';
import { Cloud, isIntact, type Listing } from '@kestack/connect-hub/testing';
import { hubCloudLayer } from '../../frame.ts';

let asked: Array<string> = [];

let signedIn: User | null = null;

const fetched = (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init);
  if (signedIn !== null) request.headers.set('cookie', signedIn.cookie);
  request.headers.set('origin', new URL(request.url).origin);
  asked.push(new URL(request.url).pathname.replace(/\/$/, ''));
  return cloudAs(signedIn)(request);
};

beforeAll(async () => {
  await setUp();
  vi.stubGlobal('location', new URL(`${CLOUD}/`));
  vi.stubGlobal('fetch', fetched);
});

afterAll(() => vi.unstubAllGlobals());

const hubOf = (user: User | null) => {
  asked = [];
  signedIn = user;
};

afterEach(() => answering.clear());

const todos = (status: LivePlugins[string]['status']): LivePlugins => ({
  todos: { version: '1.0.0', title: 'To-dos', status, update: null },
});

const lineOf = (host: string) => {
  let line: ReadableStreamDefaultController<Uint8Array>;
  let plugins = todos({ _tag: 'Ready' });
  const bytes = () => new TextEncoder().encode(liveLine(plugins));
  const reports: Array<string> = [];
  answering.set(host, async (request) => {
    if (request.url.endsWith('/report')) {
      reports.push(request.url);
      return new Response(null, { status: 202 });
    }
    return new Response(
      new ReadableStream<Uint8Array>({
        start: (controller) => {
          line = controller;
          controller.enqueue(bytes());
        },
      }),
    );
  });
  return {
    reports,
    say: (next: LivePlugins) => {
      plugins = next;
      line.enqueue(bytes());
    },
  };
};

class Nope extends Schema.TaggedError<Nope>()('Nope', {
  why: Schema.String,
}) {}

const OnComputer = RpcGroup.make(
  Rpc.make('echo', {
    payload: { text: Schema.String },
    success: Schema.String,
  }),
  Rpc.make('fail', { payload: {}, error: Nope }),
  Rpc.make('ticks', { payload: {}, success: Schema.Number, stream: true }),
);

const FILE = new TextEncoder().encode('hello world');
const UI = new TextEncoder().encode('document.title = "todos";');
const CSS = new TextEncoder().encode('body { margin: 0 }');

const computerAt = (id: string) => {
  const seen = { signed: [] as Array<boolean>, ticking: 0, stopped: 0 };
  const rpc = server(
    OnComputer,
    OnComputer.toLayer({
      echo: ({ text }) => Effect.succeed(text),
      fail: () => Effect.fail(new Nope({ why: 'no' })),
      ticks: () =>
        Stream.iterate(0, (n) => n + 1).pipe(
          Stream.tap(() => Effect.sync(() => void (seen.ticking += 1))),
          Stream.mapEffect((n) => Effect.as(Effect.sleep('5 millis'), n)),
          Stream.ensuring(Effect.sync(() => void (seen.stopped += 1))),
        ),
    }),
  );
  answering.set(`${id}.tunnel.test`, async (request) => {
    const url = new URL(request.url);
    const path = url.pathname;
    seen.signed.push(
      await verifyForward(
        `key-${id}`,
        {
          method: request.method,
          plugin: path.split('/')[2] ?? '',
          computer: id,
          path,
        },
        request.headers.get(FORWARD_HEADER),
        cloudNow,
      ),
    );
    if (path === '/plugins/connect/live')
      return new Response(
        new ReadableStream<Uint8Array>({
          start: (controller) =>
            controller.enqueue(
              new TextEncoder().encode(liveLine(todos({ _tag: 'Ready' }))),
            ),
        }),
      );
    if (path.endsWith('/report')) return new Response(null, { status: 202 });
    if (path === '/plugins/todos/rpc') return rpc(request);
    if (path === '/plugins/todos/ui/ui.mjs') return new Response(UI);
    if (path === '/plugins/todos/ui/ui.css') return new Response(CSS);
    if (path === '/plugins/todos/files/notes/one.txt') {
      const range = /^bytes=(\d+)-(\d+)$/.exec(
        request.headers.get('range') ?? '',
      );
      if (range === null)
        return new Response(FILE, {
          headers: {
            'content-type': 'text/plain',
            'content-length': `${FILE.length}`,
          },
        });
      const from = Number(range[1]);
      const to = Number(range[2]);
      return new Response(FILE.slice(from, to + 1), {
        status: 206,
        headers: {
          'content-type': 'text/plain',
          'content-range': `bytes ${from}-${to}/${FILE.length}`,
        },
      });
    }
    return new Response('Not found', { status: 404 });
  });
  return seen;
};

const withHub = <A>(
  user: User,
  use: (hub: {
    readonly cloud: Cloud['Service'];
    readonly now: () => Listing | undefined;
  }) => Promise<A>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      let last: Listing | undefined;
      yield* Effect.forkScoped(
        Stream.runForEach(cloud.listing(user.id), (now) =>
          Effect.sync(() => void (last = now)),
        ),
      );
      return yield* Effect.promise(() => use({ cloud, now: () => last }));
    }).pipe(Effect.provide(hubCloudLayer(CLOUD)), Effect.scoped),
  );

const computersIn = (now: Listing | undefined) =>
  now?._tag === 'Listed' ? now.computers : [];

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

const flip = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(Effect.flip(effect));

describe('the Hub’s listing, from Cloud and each Computer’s Live line', () => {
  it('lists nothing for a browser signed out, and says why', async () => {
    const ada = signIn('ada');
    hubOf(null);
    await withHub(ada, async ({ now }) => {
      await vi.waitFor(() => expect(now()?._tag).toBe('Unreachable'));
    });
  });

  it('asks Cloud once, then shows each app as its Computer says it is, live', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(reportOf('hub1', { ready: ['todos'] })),
    );
    const line = lineOf('hub1.tunnel.test');
    hubOf(ada);
    await withHub(ada, async ({ now }) => {
      await vi.waitFor(() =>
        expect(computersIn(now())[0]?.plugins[0]).toMatchObject({
          title: 'To-dos',
          status: { _tag: 'Ready' },
        }),
      );
      line.say(todos({ _tag: 'Failed', why: 'It broke.' }));
      await vi.waitFor(() =>
        expect(computersIn(now())[0]?.plugins[0]?.status).toEqual({
          _tag: 'Failed',
          why: 'It broke.',
        }),
      );
      expect(asked).toEqual([HUB_PATH, `${HUB_LIVE_PATH}hub1`]);
    });
  });

  it('shows a Computer whose line does not answer as offline, though Cloud heard from it lately', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(reportOf('down-hub', { ready: ['todos'] })),
    );
    hubOf(ada);
    await withHub(ada, async ({ now }) => {
      await vi.waitFor(() =>
        expect(computersIn(now()).map(({ online }) => online)).toEqual([false]),
      );
    });
  });

  it('has the list again by the time a change ends, and has told the Computer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(reportOf('hub2', { ready: ['todos'] })),
    );
    const line = lineOf('hub2.tunnel.test');
    hubOf(ada);
    await withHub(ada, async ({ cloud, now }) => {
      await vi.waitFor(() => expect(computersIn(now())).toHaveLength(1));
      await run(
        cloud.change(ada.id, {
          _tag: 'Stop',
          computer: 'hub2',
          plugin: 'todos',
        }),
      );
      expect(line.reports).toEqual([
        'https://hub2.tunnel.test/plugins/connect/report',
      ]);
      await vi.waitFor(() =>
        expect(computersIn(now())[0]?.plugins[0]?.running).toBe(false),
      );
      expect(asked.filter((path) => path === HUB_PATH)).toHaveLength(3);
    });
  });

  it('asks again when a Computer runs an app its list does not have', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(reportOf('hub3', { ready: ['todos'] })),
    );
    const line = lineOf('hub3.tunnel.test');
    hubOf(ada);
    await withHub(ada, async ({ now }) => {
      await vi.waitFor(() => expect(computersIn(now())).toHaveLength(1));
      await as(ada, (m) =>
        m.AddPlugin({ source: 'github.com/ada/p#notes', computer: null }),
      );
      line.say({
        ...todos({ _tag: 'Ready' }),
        notes: {
          version: '1.0.0',
          title: 'Notes',
          status: { _tag: 'Ready' },
          update: null,
        },
      });
      await vi.waitFor(
        () => expect(computersIn(now())[0]?.plugins).toHaveLength(2),
        { timeout: 4_000 },
      );
    });
  });

  it('says which apps Cloud offers, and why one it does not offer was not added', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(reportOf('hub4', { ready: ['todos'] })),
    );
    lineOf('hub4.tunnel.test');
    hubOf(ada);
    await withHub(ada, async ({ cloud }) => {
      const offered = await run(
        Stream.runCollect(Stream.take(cloud.releases(ada.id), 1)),
      );
      expect(Array.from(offered)).toEqual([[]]);
      const refused = await flip(
        cloud.change(ada.id, {
          _tag: 'Install',
          computer: 'hub4',
          plugin: 'notes',
          runner: 'process',
        }),
      );
      expect(refused.reason).toBe('Connect doesn’t offer this app any more.');
    });
  });
});

describe('a frame’s calls, relayed by the Hub through Cloud to its Computer', () => {
  const AT = (user: User) => ({ plugin: 'todos', account: user.id });

  const ready = async (id: string) => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf(id, { ready: ['todos'] })));
    const seen = computerAt(id);
    hubOf(ada);
    return { ada, seen };
  };

  it('calls an action and hears its own error, each forward signed for that Computer', async () => {
    const { ada, seen } = await ready('relay1');
    await withHub(ada, async ({ cloud }) => {
      expect(
        await run(
          cloud.call(AT(ada), {
            computer: 'relay1',
            action: 'echo',
            input: { text: 'hi' },
          }),
        ),
      ).toBe('hi');
      const failed = await flip(
        cloud.call(AT(ada), { computer: 'relay1', action: 'fail', input: {} }),
      );
      expect(failed).toMatchObject({
        _tag: 'CallFailed',
        error: { _tag: 'Nope', why: 'no' },
      });
    });
    expect(seen.signed.length).toBeGreaterThan(0);
    expect(seen.signed.every(Boolean)).toBe(true);
  });

  it('streams, and stops the stream on the Computer once the frame leaves it', async () => {
    const { ada, seen } = await ready('relay2');
    await withHub(ada, async ({ cloud }) => {
      const ticks = await run(
        cloud
          .stream(AT(ada), { computer: 'relay2', action: 'ticks', input: {} })
          .pipe(Stream.take(3), Stream.runCollect),
      );
      expect([...ticks]).toEqual([0, 1, 2]);
      await vi.waitFor(() => expect(seen.stopped).toBe(1), { timeout: 3000 });
      const after = seen.ticking;
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(seen.ticking).toBe(after);
    });
  });

  it('reads a file whole and by range', async () => {
    const { ada } = await ready('relay3');
    await withHub(ada, async ({ cloud }) => {
      const whole = await run(
        Stream.runCollect(
          cloud.readFile(AT(ada), {
            computer: 'relay3',
            path: 'notes/one.txt',
          }),
        ),
      );
      expect([...whole][0]).toEqual({
        _tag: 'Head',
        size: FILE.length,
        type: 'text/plain',
      });
      const part = await run(
        Stream.runCollect(
          cloud.readFile(AT(ada), {
            computer: 'relay3',
            path: 'notes/one.txt',
            range: { offset: 6, length: 5 },
          }),
        ),
      );
      expect([...part]).toEqual([
        { _tag: 'Head', size: FILE.length, type: 'text/plain' },
        { _tag: 'Bytes', bytes: FILE.slice(6, 11) },
      ]);
      const gone = await flip(
        Stream.runCollect(
          cloud.readFile(AT(ada), { computer: 'relay3', path: 'notes/no.txt' }),
        ),
      );
      expect(gone._tag).toBe('FileNotFound');
    });
  });

  it('gives a link to a file that anyone holding it can fetch, and nothing else', async () => {
    const { ada } = await ready('relay4');
    await withHub(ada, async ({ cloud }) => {
      const link = await run(
        cloud.fileLink(AT(ada), { computer: 'relay4', path: 'notes/one.txt' }),
      );
      expect(link.url).toMatch(
        new RegExp(`^${CLOUD.replaceAll('.', '\\.')}/p/todos/file/`),
      );
      const held = await cloudAs(null)(new Request(link.url));
      expect(held.status).toBe(200);
      expect(new Uint8Array(await held.arrayBuffer())).toEqual(FILE);
      const ranged = await cloudAs(null)(
        new Request(link.url, { headers: { range: 'bytes=0-4' } }),
      );
      expect(ranged.status).toBe(206);
      expect(await ranged.text()).toBe('hello');
      const otherPlugin = await cloudAs(null)(
        new Request(link.url.replace('/p/todos/', '/p/notes/')),
      );
      expect(otherPlugin.status).toBe(403);
    });
  });

  it('fetches the Plugin’s Bundle and every file in it, each as listed', async () => {
    const { ada } = await ready('relay5');
    await as(ada, (m) =>
      m.Report(
        reportOf('relay5', { ready: ['todos'], versions: { todos: '1.0.0' } }),
      ),
    );
    await withHub(ada, async ({ cloud }) => {
      const bundle: Bundle = await run(cloud.bundle(AT(ada)));
      expect(bundle).toMatchObject({
        name: 'todos',
        version: '1.0.0',
        entry: 'c/relay5/ui/ui.mjs',
      });
      expect(bundle.files.map(({ path }) => path).toSorted()).toEqual([
        'c/relay5/ui/ui.css',
        'c/relay5/ui/ui.mjs',
      ]);
      for (const file of bundle.files) {
        const bytes = await run(cloud.bundleFile(AT(ada), file));
        expect(await isIntact(file, bytes)).toBe(true);
      }
    });
  });

  it('turns an app off and on for one Computer, and relays nothing to it while off', async () => {
    const { ada } = await ready('relay6');
    await runningAll(ada, (m) =>
      m.Report(reportOf('relay6b', { ready: ['todos'] })),
    );
    computerAt('relay6b');
    const todosOn = (listing: Listing | undefined) =>
      computersIn(listing).find(({ id }) => id === 'relay6')?.plugins[0]?.on;
    await withHub(ada, async ({ cloud, now }) => {
      await vi.waitFor(() => expect(todosOn(now())).toBe(true));
      await run(
        cloud.change(ada.id, {
          _tag: 'TurnOff',
          computer: 'relay6',
          plugin: 'todos',
        }),
      );
      await vi.waitFor(() => expect(todosOn(now())).toBe(false));
      expect(
        await flip(
          cloud.call(AT(ada), {
            computer: 'relay6',
            action: 'echo',
            input: { text: 'hi' },
          }),
        ),
      ).toMatchObject({
        _tag: 'Refused',
        reason: 'Cloud doesn’t list that Computer for this app.',
      });
      await run(
        cloud.change(ada.id, {
          _tag: 'TurnOn',
          computer: 'relay6',
          plugin: 'todos',
          runner: 'process',
        }),
      );
      await vi.waitFor(() => expect(todosOn(now())).toBe(true));
      expect(
        await run(
          cloud.call(AT(ada), {
            computer: 'relay6',
            action: 'echo',
            input: { text: 'back' },
          }),
        ),
      ).toBe('back');
    });
  });

  it('refuses a frame of one account reaching another account’s Computer', async () => {
    const { ada } = await ready('relay7');
    const grace = await signInWithTodos('grace');
    hubOf(grace);
    await withHub(grace, async ({ cloud }) => {
      const at = { plugin: 'todos', account: grace.id };
      expect(
        await flip(
          cloud.call(at, {
            computer: 'relay7',
            action: 'echo',
            input: { text: 'hi' },
          }),
        ),
      ).toMatchObject({
        _tag: 'Refused',
        reason: 'Cloud doesn’t list that Computer for this app.',
      });
      expect(
        (
          await flip(
            Stream.runCollect(
              cloud.readFile(at, { computer: 'relay7', path: 'notes/one.txt' }),
            ),
          )
        )._tag,
      ).not.toBe('Head');
      expect(
        await flip(
          cloud.fileLink(at, { computer: 'relay7', path: 'notes/one.txt' }),
        ),
      ).toMatchObject({ _tag: 'FileNotFound' });
    });
    expect(ada.id).not.toBe(grace.id);
  });
});
