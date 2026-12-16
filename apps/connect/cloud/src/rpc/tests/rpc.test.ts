import { Effect } from 'effect';
import { beforeAll, describe, expect, it } from 'vitest';
import { HEARTBEAT_PATH } from '@kestack/connect-cloud-contract/heartbeat';
import { CLI_CONTRACTS } from '@kestack/connect-cloud-contract/update';
import { HUB_PATH } from '@kestack/connect-cloud-contract/hub';
import { verifyCredential } from '@kestack/connect-cloud-contract/forward';
import type { ReleaseList } from '@kestack/connect-cloud-contract/releases';
import {
  as,
  callOn,
  CLOUD,
  cloudAs,
  reportOf,
  runningAll,
  setUp,
  signIn,
  signInWithTodos,
  SITE,
  TODOS,
  tunnels,
  type User,
} from '../../testing.js';

beforeAll(setUp);

const UPDATE_LINE =
  'This CLI is too old for Cloud: run `npm i -g @kestack/connect@latest`, then start it again.';

const NOTES = 'github.com/ada/plugins#notes';

const HASH = 'a'.repeat(64);

const ARCHIVE = '/releases/todos-aaaaaaaaaaaa.tgz';

const RELEASES: ReleaseList = [
  {
    name: 'todos',
    title: 'To-dos',
    about: 'Things to do.',
    note: 'Sorts by date.',
    builtAt: 1_700_000_000_000,
    from: { _tag: 'Archive', url: ARCHIVE, hash: HASH },
  },
  {
    name: 'bot',
    title: 'Bot',
    about: 'Talks to every app.',
    note: 'Built from this folder as you change it.',
    builtAt: null,
    from: { _tag: 'Folder', path: '/repo/apps/connect/plugins/bot' },
  },
];

const withReleases = (user: User | null) =>
  cloudAs(user, { releases: RELEASES });

const offOf = async (user: User, plugin: string) =>
  (await as(user, (m) => m.PluginList())).find(({ name }) => name === plugin)
    ?.off;

describe('the Heartbeat', () => {
  it('answers each Plugin on the list with its Source, on, and a Credential naming the User, Computer and Plugin', async () => {
    const ada = await signInWithTodos('ada');
    const { plugins } = await runningAll(ada, (m) => m.Report(reportOf('m1')));
    expect(plugins).toMatchObject([
      {
        plugin: 'todos',
        source: TODOS,
        official: false,
        on: true,
        running: true,
        runner: 'process',
      },
    ]);
    expect(
      await verifyCredential('key-m1', plugins[0]!.credential, Date.now()),
    ).toMatchObject({ user: ada.id, computer: 'm1', plugin: 'todos' });
    expect(
      await verifyCredential('key-other', plugins[0]!.credential, Date.now()),
    ).toBeNull();
  });

  it('keeps the Tunnel URL in D1 but never shows it, or the key, to the Hub', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(reportOf('m2', { versions: { todos: '1.2.0' } })),
    );
    const [listed] = await as(ada, (m) => m.List());
    expect(listed).not.toHaveProperty('url');
    expect(listed).not.toHaveProperty('key');
    expect(listed!.plugins).toEqual([
      {
        plugin: 'todos',
        runner: 'process',
        running: true,
        on: true,
        version: '1.2.0',
        status: { _tag: 'Starting', line: null },
        title: null,
        update: null,
        takesLinks: false,
      },
    ]);
    expect(listed!.kind).toBeNull();
  });

  it('shows the Hub whether a Plugin takes shared links, as its Computer reported', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) =>
      m.Report({
        ...reportOf('m4', { ready: ['todos'] }),
        plugins: {
          todos: {
            version: '0.0.3',
            title: 'To-dos',
            takesLinks: true,
            status: { _tag: 'Ready' },
            update: null,
          },
        },
      }),
    );
    const listed = (await as(ada, (m) => m.List())).find(
      ({ id }) => id === 'm4',
    );
    expect(listed?.plugins).toMatchObject([
      { plugin: 'todos', takesLinks: true },
    ]);
  });

  it('shows the Hub what each Computer reported: its kind, and each Plugin’s title and the update it did not take', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) =>
      m.Report({
        ...reportOf('m3', { kind: 'mac', ready: ['todos'] }),
        plugins: {
          todos: {
            version: '0.0.3',
            title: 'To-dos',
            status: { _tag: 'Ready' },
            update: '0.0.4 not taken: it would break a table',
          },
        },
      }),
    );
    const [listed] = await as(ada, (m) => m.List());
    expect(listed).toMatchObject({
      kind: 'mac',
      plugins: [
        {
          plugin: 'todos',
          version: '0.0.3',
          title: 'To-dos',
          update: '0.0.4 not taken: it would break a table',
        },
      ],
    });
  });

  it("refuses another User's Computer id, and a removed one", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report(reportOf('taken')));
    expect(
      await as(bob, (m) => Effect.flip(m.Report(reportOf('taken')))),
    ).toMatchObject({ _tag: 'ConnectionTaken' });
    await as(ada, (m) => m.Remove({ id: 'taken' }));
    expect(
      await as(ada, (m) => Effect.flip(m.Report(reportOf('taken')))),
    ).toMatchObject({ _tag: 'ConnectionRemoved' });
  });

  it('refuses a call with no Sign-in, and one that names an Origin', async () => {
    expect(
      await as(null, (m) => Effect.flip(m.Report(reportOf('nobody')))),
    ).toMatchObject({ _tag: 'Unauthenticated' });
    const forged = await cloudAs(signIn('ada'))(
      new Request(`${CLOUD}${HEARTBEAT_PATH}`, {
        method: 'POST',
        headers: { origin: SITE, 'content-type': 'text/plain' },
        body: '{}',
      }),
    );
    expect(forged.status).toBe(403);
  });

  it('answers a CLI that sends no generations 426 with the update line, and keeps nothing of it', async () => {
    const ada = signIn('ada');
    const refused = await callOn(
      cloudAs(ada),
      (m) => Effect.flip(m.Report(reportOf('old'))),
      { contracts: null },
    );
    expect(refused).toMatchObject({ _tag: 'RpcClientError' });
    expect(await as(ada, (m) => m.List())).toEqual([]);
    const response = await cloudAs(null)(
      new Request(`${CLOUD}${HEARTBEAT_PATH}`, {
        method: 'POST',
        body: '',
      }),
    );
    expect(response.status).toBe(426);
    expect(await response.text()).toBe(UPDATE_LINE);
  });

  it('refuses a CLI on another Heartbeat after a deploy, and lists it as outdated', async () => {
    const ada = signIn('ada');
    await callOn(cloudAs(ada), (m) => m.Report(reportOf('before')));
    const deployed = cloudAs(ada, {
      contracts: {
        ...CLI_CONTRACTS,
        heartbeat: CLI_CONTRACTS['heartbeat']! + 1,
      },
    });
    const refused = await callOn(deployed, (m) =>
      Effect.flip(m.Report(reportOf('before'))),
    );
    expect(refused).toMatchObject({ _tag: 'RpcClientError' });
    const listed = await callOn(deployed, (m) => m.List());
    expect(listed.find(({ id }) => id === 'before')?.outdated).toBe(true);
    expect(
      (await as(ada, (m) => m.List())).find(({ id }) => id === 'before')
        ?.outdated,
    ).toBe(false);
  });
});

describe("the User's Plugin list", () => {
  it('starts with no Plugins, not even Connect’s own, and takes a Source by its text', async () => {
    const ada = signIn('ada');
    expect(await as(ada, (m) => m.PluginList())).toEqual([]);
    expect((await as(ada, (m) => m.Report(reportOf('a0')))).plugins).toEqual(
      [],
    );
    expect(
      await as(ada, (m) =>
        m.AddPlugin({
          source: 'github.com/pkishorez/monorepo#todos',
          computer: null,
        }),
      ),
    ).toEqual({ name: 'todos', source: TODOS, official: false, off: [] });
    const added = await as(ada, (m) =>
      m.AddPlugin({ source: NOTES, computer: null }),
    );
    expect(added).toEqual({
      name: 'notes',
      source: {
        _tag: 'GitHub',
        owner: 'ada',
        repo: 'plugins',
        plugin: 'notes',
      },
      official: false,
      off: [],
    });
    const onAt = async (id: string) =>
      (await as(ada, (m) => m.Report(reportOf(id)))).plugins.map(
        ({ plugin, on }) => `${plugin} ${on ? 'on' : 'off'}`,
      );
    expect(await onAt('a0')).toEqual(['notes on', 'todos on']);
    expect(await onAt('a1')).toEqual(['notes off', 'todos off']);
  });

  it('keeps names unique per User, and refuses what is not a Source', async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.AddPlugin({ source: NOTES, computer: null }));
    expect(
      await as(ada, (m) =>
        Effect.flip(
          m.AddPlugin({
            source: 'github.com/grace/other#notes',
            computer: null,
          }),
        ),
      ),
    ).toMatchObject({ _tag: 'PluginTaken', name: 'notes' });
    expect(
      await as(ada, (m) =>
        m.AddPlugin({ source: 'github.com/grace/fork#todos', computer: null }),
      ),
    ).toMatchObject({ name: 'todos', official: false });
    expect(
      await as(ada, (m) =>
        Effect.flip(m.AddPlugin({ source: 'notes', computer: null })),
      ),
    ).toMatchObject({ _tag: 'SourceInvalid' });
    expect(
      await as(bob, (m) =>
        m.AddPlugin({ source: 'github.com/grace/other#notes', computer: null }),
      ),
    ).toMatchObject({ name: 'notes' });
  });

  it('removes a Plugin, which may come back', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.AddPlugin({ source: NOTES, computer: null }));
    await as(ada, (m) => m.RemovePlugin({ name: 'notes' }));
    expect(
      (await as(ada, (m) => m.PluginList())).map(({ name }) => name),
    ).toEqual(['todos']);
    expect(
      await as(ada, (m) => Effect.flip(m.RemovePlugin({ name: 'notes' }))),
    ).toMatchObject({ _tag: 'PluginNotFound' });
    await as(ada, (m) => m.RemovePlugin({ name: 'todos' }));
    expect(await as(ada, (m) => m.PluginList())).toEqual([]);
    await as(ada, (m) =>
      m.AddPlugin({ source: './plugins/local-notes', computer: null }),
    );
    expect(
      (await as(ada, (m) => m.PluginList())).map(({ name }) => name),
    ).toEqual(['local-notes']);
  });

  it('turns a Plugin off and on per Computer, and stops and starts it there', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('p1')));
    await runningAll(ada, (m) => m.Report(reportOf('p2')));
    await as(ada, (m) => m.TurnOff({ id: 'p1', plugin: 'todos' }));
    expect(
      (await as(ada, (m) => m.Report(reportOf('p1')))).plugins[0],
    ).toMatchObject({ on: false });
    expect(
      (await as(ada, (m) => m.Report(reportOf('p2')))).plugins[0],
    ).toMatchObject({ on: true });
    expect(
      await as(ada, (m) => Effect.flip(m.Stop({ id: 'p1', plugin: 'todos' }))),
    ).toMatchObject({ _tag: 'PluginOff' });
    await as(ada, (m) =>
      m.TurnOn({ id: 'p1', plugin: 'todos', runner: 'docker' }),
    );
    await as(ada, (m) => m.Stop({ id: 'p1', plugin: 'todos' }));
    expect(
      (await as(ada, (m) => m.Report(reportOf('p1')))).plugins[0],
    ).toMatchObject({ on: true, running: false, runner: 'docker' });
    expect(
      await as(ada, (m) =>
        Effect.flip(m.TurnOff({ id: 'nope', plugin: 'todos' })),
      ),
    ).toMatchObject({ _tag: 'ConnectionNotFound' });
    expect(
      await as(ada, (m) =>
        Effect.flip(m.TurnOff({ id: 'p1', plugin: 'ghost' })),
      ),
    ).toMatchObject({ _tag: 'PluginNotFound' });
  });
});

describe('a Computer and the apps on it', () => {
  it('starts a new Computer with no apps, and changes nothing when one reports again', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.AddPlugin({ source: NOTES, computer: null }));
    const first = await as(ada, (m) => m.Report(reportOf('c1')));
    expect(first.plugins.map(({ plugin, on }) => [plugin, on])).toEqual([
      ['notes', false],
      ['todos', false],
    ]);
    expect(await offOf(ada, 'todos')).toEqual(['c1']);
    await as(ada, (m) =>
      m.TurnOn({ id: 'c1', plugin: 'todos', runner: 'process' }),
    );
    const again = await as(ada, (m) => m.Report(reportOf('c1')));
    expect(again.plugins.map(({ plugin, on }) => [plugin, on])).toEqual([
      ['notes', false],
      ['todos', true],
    ]);
    await as(ada, (m) => m.Report(reportOf('c2')));
    expect(await offOf(ada, 'todos')).toEqual(['c2']);
    expect(await offOf(ada, 'notes')).toEqual(['c1', 'c2']);
  });

  it('takes an app off the list once it is off on every Computer, and keeps it while one still runs it', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('t1')));
    await runningAll(ada, (m) => m.Report(reportOf('t2')));
    await as(ada, (m) => m.TurnOff({ id: 't1', plugin: 'todos' }));
    expect(await offOf(ada, 'todos')).toEqual(['t1']);
    await as(ada, (m) => m.TurnOff({ id: 't2', plugin: 'todos' }));
    expect(await as(ada, (m) => m.PluginList())).toEqual([]);
    expect((await as(ada, (m) => m.Report(reportOf('t2')))).plugins).toEqual(
      [],
    );
    expect(
      await as(ada, (m) =>
        Effect.flip(m.TurnOff({ id: 't2', plugin: 'todos' })),
      ),
    ).toMatchObject({ _tag: 'PluginNotFound' });
  });
});

describe('an app of your own', () => {
  it('takes a folder only under a local- name, and an address only under another', async () => {
    const ada = signIn('ada');
    const refused = (source: string) =>
      callOn(withReleases(ada), (m) =>
        Effect.flip(m.AddPlugin({ source, computer: null })),
      );
    expect(await refused('./plugins/notes')).toMatchObject({
      _tag: 'NotLocalName',
      name: 'notes',
    });
    expect(await refused('./plugins/local-')).toMatchObject({
      _tag: 'NotLocalName',
    });
    expect(await refused('github.com/ada/plugins#local-notes')).toMatchObject({
      _tag: 'PluginTaken',
      name: 'local-notes',
    });
    expect(await refused('github.com/ada/fork#todos')).toMatchObject({
      _tag: 'PluginTaken',
      name: 'todos',
    });
    expect(
      await callOn(withReleases(ada), (m) =>
        m.AddPlugin({ source: NOTES, computer: null }),
      ),
    ).toMatchObject({ name: 'notes', official: false, off: [] });
    expect(await as(ada, (m) => m.PluginList())).toMatchObject([
      { name: 'notes' },
    ]);
  });

  it('is on only on the Computer that added it', async () => {
    const ada = signIn('ada');
    for (const id of ['o1', 'o2', 'o3'])
      await as(ada, (m) => m.Report(reportOf(id)));
    const added = await as(ada, (m) =>
      m.AddPlugin({ source: '/home/ada/local-notes', computer: 'o2' }),
    );
    expect(added).toEqual({
      name: 'local-notes',
      source: { _tag: 'Folder', path: '/home/ada/local-notes' },
      official: false,
      off: ['o1', 'o3'],
    });
    expect(
      await as(ada, (m) =>
        Effect.flip(
          m.AddPlugin({ source: '/elsewhere/local-notes', computer: 'o1' }),
        ),
      ),
    ).toMatchObject({ _tag: 'PluginTaken', name: 'local-notes' });
    expect(await offOf(ada, 'local-notes')).toEqual(['o1', 'o3']);
  });
});

describe('the official apps', () => {
  it('lists each app of the release list, and none where Cloud was deployed with none', async () => {
    const ada = signIn('ada');
    expect(await callOn(withReleases(ada), (m) => m.Releases())).toEqual([
      {
        name: 'todos',
        title: 'To-dos',
        about: 'Things to do.',
        note: 'Sorts by date.',
        builtAt: 1_700_000_000_000,
        version: 'aaaaaaaaaaaa',
      },
      {
        name: 'bot',
        title: 'Bot',
        about: 'Talks to every app.',
        note: 'Built from this folder as you change it.',
        builtAt: null,
        version: null,
      },
    ]);
    expect(await as(ada, (m) => m.Releases())).toEqual([]);
  });

  it('installs one on one Computer only, with its Runner, and asks that Computer to report', async () => {
    const ada = signIn('ada');
    for (const id of ['i1', 'i2', 'i3'])
      await as(ada, (m) => m.Report(reportOf(id)));
    tunnels.length = 0;
    expect(
      await callOn(withReleases(ada), (m) =>
        m.Install({ id: 'i2', plugin: 'todos', runner: 'docker' }),
      ),
    ).toEqual({
      name: 'todos',
      source: { _tag: 'Official', plugin: 'todos' },
      official: true,
      off: ['i1', 'i3'],
    });
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://i2.tunnel.test/plugins/connect/report',
    ]);
    expect(
      (await as(ada, (m) => m.Report(reportOf('i2')))).plugins,
    ).toMatchObject([
      { plugin: 'todos', official: true, on: true, runner: 'docker' },
    ]);
    expect(
      (await as(ada, (m) => m.Report(reportOf('i1')))).plugins,
    ).toMatchObject([{ plugin: 'todos', on: false }]);
    expect(
      await callOn(withReleases(ada), (m) =>
        m.Install({ id: 'i3', plugin: 'todos', runner: 'process' }),
      ),
    ).toMatchObject({ official: true, off: ['i1'] });
  });

  it('makes an app added by its address official, on that Computer, and leaves the others as they are', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('x1')));
    await as(ada, (m) => m.Report(reportOf('x2')));
    await as(ada, (m) => m.Report(reportOf('x3')));
    expect(
      await callOn(withReleases(ada), (m) =>
        m.Install({ id: 'x2', plugin: 'todos', runner: 'process' }),
      ),
    ).toEqual({
      name: 'todos',
      source: { _tag: 'Official', plugin: 'todos' },
      official: true,
      off: ['x3'],
    });
  });

  it("refuses a Computer that is not the User's, and an app not on the release list", async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report(reportOf('r-ada')));
    const install = (plugin: string) => ({
      id: 'r-ada',
      plugin,
      runner: 'process' as const,
    });
    expect(
      await callOn(withReleases(bob), (m) =>
        Effect.flip(m.Install(install('todos'))),
      ),
    ).toMatchObject({ _tag: 'ConnectionNotFound' });
    expect(
      await callOn(withReleases(ada), (m) =>
        Effect.flip(m.Install(install('library'))),
      ),
    ).toMatchObject({ _tag: 'PluginNotFound', name: 'library' });
    expect(
      await as(ada, (m) => Effect.flip(m.Install(install('todos')))),
    ).toMatchObject({ _tag: 'PluginNotFound', name: 'todos' });
    expect(await as(ada, (m) => m.PluginList())).toEqual([]);
  });

  it('tells a Computer where each one really comes from, and leaves one no longer released as it is kept', async () => {
    const ada = signIn('ada');
    await as(ada, (m) => m.Report(reportOf('h1')));
    for (const plugin of ['todos', 'bot'])
      await callOn(withReleases(ada), (m) =>
        m.Install({ id: 'h1', plugin, runner: 'process' }),
      );
    await as(ada, (m) => m.AddPlugin({ source: NOTES, computer: null }));
    const sources = async (answer: ReturnType<typeof cloudAs>) =>
      (await callOn(answer, (m) => m.Report(reportOf('h1')))).plugins.map(
        ({ plugin, source, official }) => ({ plugin, source, official }),
      );
    expect(await sources(withReleases(ada))).toEqual([
      {
        plugin: 'bot',
        source: { _tag: 'Folder', path: '/repo/apps/connect/plugins/bot' },
        official: true,
      },
      {
        plugin: 'notes',
        source: {
          _tag: 'GitHub',
          owner: 'ada',
          repo: 'plugins',
          plugin: 'notes',
        },
        official: false,
      },
      {
        plugin: 'todos',
        source: { _tag: 'Release', plugin: 'todos', url: ARCHIVE, hash: HASH },
        official: true,
      },
    ]);
    expect(await sources(cloudAs(ada))).toMatchObject([
      { plugin: 'bot', source: { _tag: 'Official', plugin: 'bot' } },
      { plugin: 'notes' },
      { plugin: 'todos', source: { _tag: 'Official', plugin: 'todos' } },
    ]);
  });

  it('serves a release archive from its files, and answers 404, never the Hub, for one it does not have', async () => {
    const hub = {
      files: [],
      file: async (path: string) =>
        `/${path}` === ARCHIVE ? new Response('archive') : null,
    };
    const asked: Array<string> = [];
    const ask = (path: string, method = 'GET') =>
      cloudAs(null, { hub })(
        new Request(`${CLOUD}${path}`, { method }),
        async (request) => {
          asked.push(request.url);
          return new Response('the Hub');
        },
      );
    const found = await ask(ARCHIVE);
    expect(found.status).toBe(200);
    expect(await found.text()).toBe('archive');
    expect((await ask('/releases/ghost.tgz')).status).toBe(404);
    expect((await ask(ARCHIVE, 'POST')).status).toBe(404);
    expect(asked).toEqual([]);
    expect(await (await ask('/settings')).text()).toBe('the Hub');
  });
});

describe("the Hub's calls", () => {
  it('asks the Computers a change is for to report at once, and takes it even when one does not answer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('n1')));
    await runningAll(ada, (m) => m.Report(reportOf('down-n2')));
    await runningAll(ada, (m) => m.Report({ ...reportOf('n3'), url: null }));
    const nudged = async (change: () => Promise<unknown>) => {
      tunnels.length = 0;
      await change();
      return tunnels.map(({ url, request }) => `${request.method} ${url}`);
    };
    const n1 = 'POST https://n1.tunnel.test/plugins/connect/report';
    const n2 = 'POST https://down-n2.tunnel.test/plugins/connect/report';
    const todos = { id: 'n1', plugin: 'todos' };
    expect(await nudged(() => as(ada, (m) => m.Stop(todos)))).toEqual([n1]);
    expect(await nudged(() => as(ada, (m) => m.Start(todos)))).toEqual([n1]);
    expect(await nudged(() => as(ada, (m) => m.TurnOff(todos)))).toEqual([n1]);
    expect(
      await nudged(() =>
        as(ada, (m) => m.TurnOn({ ...todos, runner: 'process' })),
      ),
    ).toEqual([n1]);
    expect(
      (
        await nudged(() =>
          as(ada, (m) => m.AddPlugin({ source: NOTES, computer: null })),
        )
      ).sort(),
    ).toEqual([n2, n1]);
    expect(
      (
        await nudged(() => as(ada, (m) => m.RemovePlugin({ name: 'notes' })))
      ).sort(),
    ).toEqual([n2, n1]);
    expect(
      await nudged(() =>
        as(ada, (m) => m.Rename({ id: 'n1', displayName: 'Desk' })),
      ),
    ).toEqual([]);
    expect(
      await nudged(() => as(ada, (m) => m.hub.Remove({ id: 'n1' }))),
    ).toEqual([n1]);
  });

  it('lists the Computers and the Plugin list in one call', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.Report(reportOf('one')));
    expect(await as(ada, (m) => m.Listing())).toEqual({
      computers: await as(ada, (m) => m.List()),
      plugins: await as(ada, (m) => m.PluginList()),
      behind: {},
    });
  });

  it('reloads a Plugin on one Computer, or says why it could not', async () => {
    const ada = await signInWithTodos('ada');
    const reload = (id: string) =>
      as(ada, (m) => Effect.result(m.Reload({ id, plugin: 'todos' })));
    await runningAll(ada, (m) => m.Report(reportOf('re1')));
    await runningAll(ada, (m) => m.Report(reportOf('downre')));
    tunnels.length = 0;
    expect((await reload('re1'))._tag).toBe('Success');
    expect(tunnels.map(({ url, request }) => [request.method, url])).toEqual([
      ['POST', 'https://re1.tunnel.test/plugins/todos/restart'],
    ]);
    expect(await reload('downre')).toMatchObject({
      failure: { _tag: 'ReloadFailed', why: 'laptop did not answer.' },
    });
    expect(await reload('nope')).toMatchObject({
      failure: { _tag: 'ConnectionNotFound' },
    });
    await as(ada, (m) => m.TurnOff({ id: 're1', plugin: 'todos' }));
    expect(await reload('re1')).toMatchObject({
      failure: { _tag: 'PluginOff' },
    });
  });

  it("lists the Computers in the User's order, the unordered last, and ignores another User's", async () => {
    const ada = await signInWithTodos('ada');
    const bob = signIn('bob');
    for (const id of ['k1', 'k2', 'k3'])
      await as(ada, (m) => m.Report(reportOf(id)));
    await as(bob, (m) => m.Report(reportOf('kb')));
    const order = async (user: typeof ada) =>
      (await as(user, (m) => m.Listing())).computers.map(({ id }) => id);
    expect(await order(ada)).toEqual(['k1', 'k2', 'k3']);
    await as(ada, (m) => m.Reorder({ ids: ['k3', 'kb', 'k1'] }));
    expect(await order(ada)).toEqual(['k3', 'k1', 'k2']);
    expect(await order(bob)).toEqual(['kb']);
    await as(ada, (m) => m.Reorder({ ids: ['k2', 'k3', 'k1'] }));
    expect(await order(ada)).toEqual(['k2', 'k3', 'k1']);
  });

  it('renames a Computer and refuses one not the caller’s', async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.Report(reportOf('r1')));
    await as(ada, (m) => m.Rename({ id: 'r1', displayName: ' Desk ' }));
    expect(await as(ada, (m) => m.List())).toMatchObject([
      { displayName: 'Desk' },
    ]);
    expect(
      await as(bob, (m) =>
        Effect.flip(m.Rename({ id: 'r1', displayName: 'x' })),
      ),
    ).toMatchObject({ _tag: 'ConnectionNotFound' });
  });

  it('refuses a call from any page but the Hub 403, so no other page acts as the User', async () => {
    const ada = signIn('ada');
    const forged = await cloudAs(ada)(
      new Request(`${CLOUD}${HUB_PATH}`, {
        method: 'POST',
        headers: {
          origin: 'https://elsewhere.kishore.test',
          'content-type': 'text/plain',
        },
        body: '{}',
      }),
    );
    expect(forged.status).toBe(403);
    expect(await as(ada, (m) => m.List(), SITE).then((all) => all.length)).toBe(
      0,
    );
  });
});

describe('two changes to one app at once', () => {
  it('keeps both when the app is turned off on two Computers at once', async () => {
    const ada = await signInWithTodos('ada');
    for (const id of ['both-r1', 'both-r2', 'both-r3'])
      await runningAll(ada, (m) => m.Report(reportOf(id)));
    await Promise.all([
      as(ada, (m) => m.TurnOff({ id: 'both-r1', plugin: 'todos' })),
      as(ada, (m) => m.TurnOff({ id: 'both-r2', plugin: 'todos' })),
    ]);
    expect((await offOf(ada, 'todos'))?.toSorted()).toEqual([
      'both-r1',
      'both-r2',
    ]);
  });

  it('takes the app off the list when it is turned off on its last Computers at once', async () => {
    const ada = await signInWithTodos('ada');
    for (const id of ['both-l1', 'both-l2'])
      await runningAll(ada, (m) => m.Report(reportOf(id)));
    await Promise.all([
      as(ada, (m) => m.TurnOff({ id: 'both-l1', plugin: 'todos' })),
      as(ada, (m) => m.TurnOff({ id: 'both-l2', plugin: 'todos' })),
    ]);
    expect(await as(ada, (m) => m.PluginList())).toEqual([]);
  });

  it('keeps the app when one Computer turns it on while the last one turns it off', async () => {
    const ada = await signInWithTodos('ada');
    for (const id of ['both-k1', 'both-k2'])
      await runningAll(ada, (m) => m.Report(reportOf(id)));
    await as(ada, (m) => m.TurnOff({ id: 'both-k1', plugin: 'todos' }));
    await Promise.all([
      as(ada, (m) =>
        m.TurnOn({ id: 'both-k1', plugin: 'todos', runner: 'docker' }),
      ),
      as(ada, (m) => m.TurnOff({ id: 'both-k2', plugin: 'todos' })),
    ]);
    expect(await offOf(ada, 'todos')).toEqual(['both-k2']);
    expect(
      (await as(ada, (m) => m.Report(reportOf('both-k1')))).plugins[0],
    ).toMatchObject({ on: true, runner: 'docker' });
  });

  it('turns an app on and sets its Runner together, or not at all when the Computer is gone', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('both-g1')));
    await runningAll(ada, (m) => m.Report(reportOf('both-g2')));
    await as(ada, (m) => m.TurnOff({ id: 'both-g1', plugin: 'todos' }));
    await as(ada, (m) => m.Remove({ id: 'both-g1' }));
    expect(
      await as(ada, (m) =>
        Effect.flip(
          m.TurnOn({ id: 'both-g1', plugin: 'todos', runner: 'docker' }),
        ),
      ),
    ).toMatchObject({ _tag: 'ConnectionNotFound' });
    expect(await offOf(ada, 'todos')).toEqual(['both-g1']);
  });
});
