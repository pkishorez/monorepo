import { Effect } from 'effect';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { pluginComputerPath } from '@kestack/connect-cloud-contract/forward';
import type {
  CliRelease,
  ReleaseList,
} from '@kestack/connect-cloud-contract/releases';
import {
  CLI_CONTRACTS,
  CLI_LATEST_PATH,
  UpdateApi,
  UpdateFailed,
} from '@kestack/connect-cloud-contract/update';
import {
  answering,
  callOn,
  cloudAs,
  MIN_CLI,
  official,
  reportOf,
  setUp,
  signIn,
  SITE,
  tunnels,
  type User,
} from '../../testing.js';

beforeAll(setUp);

afterEach(() => {
  tunnels.length = 0;
  answering.clear();
});

const NEWER = 'b'.repeat(64);

const RELEASES: ReleaseList = [
  {
    name: 'todos',
    title: 'To-dos',
    about: 'Things to do.',
    note: 'Sorts by date.',
    builtAt: 1_700_000_000_000,
    from: { _tag: 'Archive', url: '/releases/todos.tgz', hash: NEWER },
    actions: 2,
  },
];

const NEWEST_CLI = '0.1.0';

const cloudOf = (user: User) =>
  cloudAs(user, {
    minCli: MIN_CLI,
    newestCli: NEWEST_CLI,
    releases: RELEASES,
  });

const reported = async (
  user: User,
  id: string,
  options: {
    readonly version?: string;
    readonly cli?: string;
    readonly actions?: number;
    readonly contracts?: Readonly<Record<string, number>>;
  } = {},
) => {
  await callOn(cloudOf(user), (m) => m.Report(reportOf(id)));
  await callOn(cloudOf(user), (m) =>
    m.TurnOn({ id, plugin: 'todos', runner: 'process' }),
  );
  const report = reportOf(id, {
    versions: { todos: options.version ?? NEWER.slice(0, 12) },
    ready: ['todos'],
  });
  await callOn(
    cloudOf(user),
    (m) =>
      m.Report({
        ...report,
        version: options.cli ?? MIN_CLI,
        plugins: {
          todos: { ...report.plugins['todos']!, actions: options.actions ?? 2 },
        },
      }),
    { contracts: options.contracts ?? CLI_CONTRACTS },
  );
};

const listing = (user: User) => callOn(cloudOf(user), (m) => m.Listing());

const pluginCall = (user: User, id: string) =>
  cloudOf(user)(
    new Request(`${SITE}${pluginComputerPath('todos', id, '/rpc')}`, {
      method: 'POST',
      headers: { cookie: user.cookie, origin: SITE },
      body: '',
    }),
  );

const computerAnswering = (id: string, answer: typeof UpdateApi) =>
  answering.set(
    `${id}.tunnel.test`,
    server(
      answer,
      UpdateApi.toLayer({
        Update: ({ restart }) =>
          restart
            ? Effect.succeed({ switched: ['todos'], held: [], restarts: true })
            : Effect.fail(new UpdateFailed({ why: 'todos would break' })),
      }),
    ),
  );

const withTodos = async (name: string) => {
  const user = signIn(name);
  await official(user, 'todos');
  return user;
};

describe('a Computer behind what Cloud lists', () => {
  it('lists nothing when it runs the newest builds', async () => {
    const ada = await withTodos('ada');
    await callOn(cloudAs(ada, { minCli: MIN_CLI, releases: RELEASES }), (m) =>
      m.Report({
        ...reportOf('even', { versions: { todos: NEWER.slice(0, 12) } }),
      }),
    );
    expect(
      (
        await callOn(
          cloudAs(ada, { minCli: MIN_CLI, releases: RELEASES }),
          (m) => m.Listing(),
        )
      ).behind,
    ).toEqual({});
  });

  it('lists a quiet update when its CLI or a Plugin is older, and still forwards to it', async () => {
    const ada = await withTodos('ada');
    await reported(ada, 'older', { version: 'aaaaaaaaaaaa' });
    expect((await listing(ada)).behind).toEqual({
      older: {
        cli: NEWEST_CLI,
        plugins: ['todos'],
        required: false,
        requiredPlugins: [],
      },
    });
    expect((await pluginCall(ada, 'older')).status).toBe(200);
  });

  it('requires an update when a contract it uses broke, and refuses every call but the update', async () => {
    const ada = await withTodos('ada');
    await reported(ada, 'broken', {
      contracts: { ...CLI_CONTRACTS, chats: CLI_CONTRACTS['chats']! + 1 },
    });
    expect((await listing(ada)).behind?.['broken']).toMatchObject({
      required: true,
    });
    tunnels.length = 0;
    const refused = await pluginCall(ada, 'broken');
    expect(refused.status).toBe(426);
    expect(await refused.json()).toMatchObject({ error: 'UpdateRequired' });
    expect(tunnels).toEqual([]);
    computerAnswering('broken', UpdateApi);
    expect(
      await callOn(cloudOf(ada), (m) => m.Update({ id: 'broken' })),
    ).toEqual({ switched: ['todos'], held: [], restarts: true });
  });

  it('restarts a Computer that must update even when its CLI version is the newest', async () => {
    const ada = await withTodos('ada');
    await reported(ada, 'regenerated', {
      cli: NEWEST_CLI,
      contracts: { ...CLI_CONTRACTS, chats: CLI_CONTRACTS['chats']! + 1 },
    });
    expect((await listing(ada)).behind?.['regenerated']).toMatchObject({
      cli: null,
      required: true,
    });
    computerAnswering('regenerated', UpdateApi);
    expect(
      await callOn(cloudOf(ada), (m) => m.Update({ id: 'regenerated' })),
    ).toEqual({ switched: ['todos'], held: [], restarts: true });
  });

  it('requires an update of one Plugin when its actions broke, and keeps the others working', async () => {
    const ada = await withTodos('ada');
    await reported(ada, 'old-actions', { actions: 1 });
    expect((await listing(ada)).behind?.['old-actions']).toMatchObject({
      required: false,
      requiredPlugins: ['todos'],
    });
    expect((await pluginCall(ada, 'old-actions')).status).toBe(426);
  });

  it('says why an update failed, and what to do when the Computer is too old for it', async () => {
    const ada = await withTodos('ada');
    await reported(ada, 'current');
    computerAnswering('current', UpdateApi);
    expect(
      await callOn(cloudAs(ada, { minCli: MIN_CLI, releases: RELEASES }), (m) =>
        Effect.flip(m.Update({ id: 'current' })),
      ),
    ).toMatchObject({ _tag: 'UpdateFailed', why: 'todos would break' });
    await reported(ada, 'ancient');
    answering.set(
      'ancient.tunnel.test',
      async () => new Response('Only signed calls', { status: 401 }),
    );
    expect(
      await callOn(cloudOf(ada), (m) =>
        Effect.flip(m.Update({ id: 'ancient' })),
      ),
    ).toMatchObject({
      _tag: 'UpdateFailed',
      why: expect.stringContaining('too old to update from here'),
    });
  });
});

describe('the newest Runtime', () => {
  const latestOf = (release?: CliRelease) =>
    cloudAs(
      null,
      release === undefined ? {} : { cliRelease: release },
    )(new Request(`${SITE}${CLI_LATEST_PATH}`));

  it('gives a launcher the Runtime this deploy built, at a full address', async () => {
    const answer = await latestOf({
      version: NEWEST_CLI,
      url: '/releases/ke-connect-bbbbbbbbbbbb.tgz',
      sha256: NEWER,
    });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({
      version: NEWEST_CLI,
      generations: CLI_CONTRACTS,
      url: `${SITE}/releases/ke-connect-bbbbbbbbbbbb.tgz`,
      sha256: NEWER,
    });
  });

  it('says it has none when the deploy built none', async () => {
    expect((await latestOf()).status).toBe(404);
  });
});
