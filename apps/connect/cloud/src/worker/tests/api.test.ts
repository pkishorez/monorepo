import { Effect } from 'effect';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  HEARTBEAT_PATH,
  VERSION_HEADER,
} from '@kestack/connect-protocol/heartbeat';
import { HUB_PATH } from '@kestack/connect-protocol/hub';
import { verifyCredential } from '@kestack/connect-protocol/forward';
import {
  as,
  callOn,
  CLOUD,
  cloudAs,
  MIN_CLI,
  reportOf,
  setUp,
  signIn,
  signInWithTodos,
  SITE,
  TODOS,
  tunnels,
} from './world.js';

beforeAll(setUp);

const NOTES = 'github.com/ada/plugins#notes';

describe('the Heartbeat', () => {
  it('answers each Plugin on the list with its Source, on, and a Credential naming the User, Computer and Plugin', async () => {
    const ada = await signInWithTodos('ada');
    const { plugins } = await as(ada, (m) => m.Report(reportOf('m1')));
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
    await as(ada, (m) =>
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

  it('answers a CLI below the Minimum CLI 426, and keeps nothing of it', async () => {
    const ada = signIn('ada');
    const refused = await callOn(
      cloudAs(ada),
      (m) => Effect.flip(m.Report(reportOf('old'))),
      { version: '0.0.8' },
    );
    expect(refused).toMatchObject({ _tag: 'RpcClientError' });
    expect(await as(ada, (m) => m.List())).toEqual([]);
    const response = await cloudAs(null)(
      new Request(`${CLOUD}${HEARTBEAT_PATH}`, {
        method: 'POST',
        headers: { [VERSION_HEADER]: '0.0.1' },
        body: '',
      }),
    );
    expect(response.status).toBe(426);
    expect(await response.text()).toMatch(`(${MIN_CLI})`);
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
        m.AddPlugin({ source: 'github.com/pkishorez/monorepo#todos' }),
      ),
    ).toEqual({ name: 'todos', source: TODOS, official: false, off: [] });
    const added = await as(ada, (m) => m.AddPlugin({ source: NOTES }));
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
    expect(
      (await as(ada, (m) => m.Report(reportOf('a1')))).plugins.map(
        ({ plugin, on }) => `${plugin} ${on ? 'on' : 'off'}`,
      ),
    ).toEqual(['notes on', 'todos on']);
  });

  it('keeps names unique per User, and refuses what is not a Source', async () => {
    const ada = signIn('ada');
    const bob = signIn('bob');
    await as(ada, (m) => m.AddPlugin({ source: NOTES }));
    expect(
      await as(ada, (m) =>
        Effect.flip(m.AddPlugin({ source: 'github.com/grace/other#notes' })),
      ),
    ).toMatchObject({ _tag: 'PluginTaken', name: 'notes' });
    expect(
      await as(ada, (m) =>
        m.AddPlugin({ source: 'github.com/grace/fork#todos' }),
      ),
    ).toMatchObject({ name: 'todos', official: false });
    expect(
      await as(ada, (m) => Effect.flip(m.AddPlugin({ source: 'notes' }))),
    ).toMatchObject({ _tag: 'SourceInvalid' });
    expect(
      await as(bob, (m) =>
        m.AddPlugin({ source: 'github.com/grace/other#notes' }),
      ),
    ).toMatchObject({ name: 'notes' });
  });

  it('removes a Plugin, which may come back', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.AddPlugin({ source: NOTES }));
    await as(ada, (m) => m.RemovePlugin({ name: 'notes' }));
    expect(
      (await as(ada, (m) => m.PluginList())).map(({ name }) => name),
    ).toEqual(['todos']);
    expect(
      await as(ada, (m) => Effect.flip(m.RemovePlugin({ name: 'notes' }))),
    ).toMatchObject({ _tag: 'PluginNotFound' });
    await as(ada, (m) => m.RemovePlugin({ name: 'todos' }));
    expect(await as(ada, (m) => m.PluginList())).toEqual([]);
    await as(ada, (m) => m.AddPlugin({ source: './plugins/notes' }));
    expect(
      (await as(ada, (m) => m.PluginList())).map(({ name }) => name),
    ).toEqual(['notes']);
  });

  it('turns a Plugin off and on per Computer, and stops and starts it there', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.Report(reportOf('p1')));
    await as(ada, (m) => m.Report(reportOf('p2')));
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

describe("the Hub's calls", () => {
  it('asks the Computers a change is for to report at once, and takes it even when one does not answer', async () => {
    const ada = await signInWithTodos('ada');
    await as(ada, (m) => m.Report(reportOf('n1')));
    await as(ada, (m) => m.Report(reportOf('down-n2')));
    await as(ada, (m) => m.Report({ ...reportOf('n3'), url: null }));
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
        await nudged(() => as(ada, (m) => m.AddPlugin({ source: NOTES })))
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
    });
  });

  it('reloads a Plugin on one Computer, or says why it could not', async () => {
    const ada = await signInWithTodos('ada');
    const reload = (id: string) =>
      as(ada, (m) => Effect.result(m.Reload({ id, plugin: 'todos' })));
    await as(ada, (m) => m.Report(reportOf('re1')));
    await as(ada, (m) => m.Report(reportOf('downre')));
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

  it("refuses a Plugin door's calls 403, though its origin is allowed, so no Plugin acts as the User", async () => {
    const ada = signIn('ada');
    const forged = await cloudAs(ada)(
      new Request(`${CLOUD}${HUB_PATH}`, {
        method: 'POST',
        headers: {
          origin: 'https://todos-plugin.kishore.test',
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
