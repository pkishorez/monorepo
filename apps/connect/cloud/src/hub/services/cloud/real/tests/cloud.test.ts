import { Effect, Layer, Stream } from 'effect';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { HUB_PATH } from '@kestack/connect-protocol/hub';
import {
  HUB_LIVE_PATH,
  liveLine,
  type LivePlugins,
} from '@kestack/connect-protocol/live';
import {
  answering,
  as,
  CLOUD,
  cloudAs,
  reportOf,
  runningAll,
  setUp,
  signInWithTodos,
  type User,
} from '../../../../../worker/tests/world.ts';
import { Cloud, type Listing } from '../../contract/index.ts';
import { cloudLayer } from '../index.ts';
import { Place } from '../../../place/contract/index.ts';
import { SignIns } from '../../../sign-ins/contract/index.ts';

const inBrowser = Layer.mergeAll(
  Layer.succeed(Place, Place.of({ phone: null, connect: CLOUD })),
  Layer.succeed(SignIns, SignIns.of({ bearer: () => Effect.succeed(null) })),
);

let asked: Array<string> = [];

let signedIn: User | null = null;

const fetched = (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init);
  request.headers.set('cookie', signedIn!.cookie);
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

const hubOf = (user: User) => {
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

const listing = (
  user: User,
  use: (hub: {
    readonly cloud: Cloud['Service'];
    readonly now: () => Listing | undefined;
  }) => Promise<void>,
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
      yield* Effect.promise(() => use({ cloud, now: () => last }));
    }).pipe(
      Effect.provide(cloudLayer.pipe(Layer.provide(inBrowser))),
      Effect.scoped,
    ),
  );

const computersIn = (now: Listing | undefined) =>
  now?._tag === 'Listed' ? now.computers : [];

it('asks Cloud once, then shows each app as its Computer says it is, live', async () => {
  const ada = await signInWithTodos('ada');
  await runningAll(ada, (m) =>
    m.Report(reportOf('hub1', { ready: ['todos'] })),
  );
  const line = lineOf('hub1.tunnel.test');
  hubOf(ada);
  await listing(ada, async ({ now }) => {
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
  await listing(ada, async ({ now }) => {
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
  await listing(ada, async ({ cloud, now }) => {
    await vi.waitFor(() => expect(computersIn(now())).toHaveLength(1));
    await Effect.runPromise(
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
  await listing(ada, async ({ now }) => {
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
  await listing(ada, async ({ cloud }) => {
    const offered = await Effect.runPromise(
      Stream.runCollect(Stream.take(cloud.releases(ada.id), 1)),
    );
    expect(Array.from(offered)).toEqual([[]]);
    const refused = await Effect.runPromise(
      Effect.flip(
        cloud.change(ada.id, {
          _tag: 'Install',
          computer: 'hub4',
          plugin: 'notes',
          runner: 'process',
        }),
      ),
    );
    expect(refused.reason).toBe('Connect doesn’t offer this app any more.');
  });
});
