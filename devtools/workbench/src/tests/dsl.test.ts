import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Definition, app, secret, workbench } from '../index.ts';

const auth = app({
  ways: {
    fake: { folder: 'auth', command: 'pnpm start:fake', serves: true },
    google: {
      folder: 'auth',
      command: 'pnpm start',
      serves: true,
      address: 'auth.example.com',
      env: { GOOGLE_CLIENT_SECRET: secret('GOOGLE_CLIENT_SECRET') },
      data: { folder: '.alchemy' },
    },
  },
});
const cloud = app({
  folder: 'cloud',
  build: 'pnpm build',
  command: 'pnpm start',
  serves: true,
  env: { AUTH_URL: auth.url, MODE: 'local' },
});
const launcher = app({
  folder: 'launcher',
  command: 'pnpm start',
  serves: true,
  env: { CLOUD_URL: cloud.url },
  data: { env: 'KESTACK_HOME' },
  instances: 'many-per-worktree',
});
const ui = app({
  folder: 'ui',
  build: 'pnpm build',
  staticSite: { files: 'dist', routes: { '/cloud': cloud.url } },
  env: { VITE_CLOUD_URL: '/cloud' },
});

const decode = Schema.decodeUnknownSync(Definition);

describe('workbench', () => {
  const written = workbench({ auth, connect: { cloud, launcher, ui } });

  it('names an app in a group by both, and alone by itself', () => {
    expect(
      Object.entries(written.apps).map(([key, { name, group }]) => [
        key,
        name,
        group,
      ]),
    ).toEqual([
      ['auth', 'auth', null],
      ['connect/cloud', 'cloud', 'connect'],
      ['connect/launcher', 'launcher', 'connect'],
      ['connect/ui', 'ui', 'connect'],
    ]);
  });

  it('gives a program that is a web app its address', () => {
    const web = app({ folder: 'web', command: 'x', serves: 'web-app' });
    const api = app({ folder: 'api', command: 'x', env: { WEB: web.url } });
    expect(workbench({ web, api }).apps['web']?.ways[0]?.run).toEqual({
      _tag: 'Command',
      command: 'x',
      serves: 'web-app',
    });
  });

  it('keeps the ways of an app in the order they are written', () => {
    expect(written.apps['auth']).toEqual({
      name: 'auth',
      group: null,
      instances: 'one-per-worktree',
      ways: [
        {
          name: 'fake',
          folder: 'auth',
          run: { _tag: 'Command', command: 'pnpm start:fake', serves: true },
          env: {},
        },
        {
          name: 'google',
          folder: 'auth',
          run: {
            _tag: 'Command',
            command: 'pnpm start',
            serves: true,
            address: 'auth.example.com',
          },
          env: {
            GOOGLE_CLIENT_SECRET: {
              _tag: 'Secret',
              name: 'GOOGLE_CLIENT_SECRET',
            },
          },
          data: { _tag: 'Folder', folder: '.alchemy' },
        },
      ],
    });
  });

  it('writes an app with no ways as one way, "default"', () => {
    expect(written.apps['connect/launcher']).toEqual({
      name: 'launcher',
      group: 'connect',
      instances: 'many-per-worktree',
      ways: [
        {
          name: 'default',
          folder: 'launcher',
          run: { _tag: 'Command', command: 'pnpm start', serves: true },
          env: {
            CLOUD_URL: { _tag: 'Reference', app: 'connect/cloud', of: 'url' },
          },
          data: { _tag: 'Env', env: 'KESTACK_HOME' },
        },
      ],
    });
    expect(written.apps['connect/ui']?.ways[0].run).toEqual({
      _tag: 'StaticSite',
      files: 'dist',
      routes: {
        '/cloud': { _tag: 'Reference', app: 'connect/cloud', of: 'url' },
      },
    });
  });

  it('says what an app is, and that only the tests of its group use it', () => {
    const bank = app({
      folder: 'bank',
      command: 'x',
      about: 'A pretend bank.',
      onlyForTests: true,
    });
    expect(workbench({ shop: { bank } }).apps['shop/bank']).toMatchObject({
      about: 'A pretend bank.',
      onlyForTests: true,
    });
    expect(() => decode(workbench({ bank }))).toThrow(
      'an app only for tests is in a group',
    );
  });

  it('is plain JSON that decodes as its Definition', () => {
    expect(decode(JSON.parse(JSON.stringify(written)))).toEqual(written);
  });

  it('refuses a reference to an app it does not hold', () => {
    expect(() => workbench({ cloud })).toThrow(/AUTH_URL takes an app/);
  });

  it('gives no url to an app with many instances, or one that may serve nothing', () => {
    const worker = app({ folder: 'worker', command: 'pnpm start' });
    const mixed = app({
      ways: {
        page: { folder: 'mixed', staticSite: { files: 'dist' } },
        worker: { folder: 'mixed', command: 'pnpm start' },
      },
    });
    // @ts-expect-error an app with many instances has no url
    expect(launcher.url).toBeUndefined();
    // @ts-expect-error an app that serves nothing has no port
    expect(worker.port).toBeUndefined();
    // @ts-expect-error one of its ways serves nothing
    expect(mixed.url).toBeUndefined();
  });

  it('lets no static site be given a secret', () => {
    // @ts-expect-error its env is written into files anyone can read
    const leaky = app({
      folder: 'ui',
      staticSite: { files: 'dist' },
      env: { VITE_KEY: secret('KEY') },
    });
    expect(() => decode(workbench({ leaky }))).toThrow(
      'the secret "KEY" would be written into files anyone can read',
    );
  });
});

describe('Definition', () => {
  const way = {
    name: 'default',
    folder: 'one',
    run: { _tag: 'Command', command: 'pnpm start', serves: true },
    env: {},
  };
  const one = {
    name: 'one',
    group: null,
    ways: [way],
    instances: 'one-per-worktree',
  };
  const many = { ...one, instances: 'many-per-worktree' };
  const quiet = {
    ...one,
    ways: [{ ...way, run: { ...way.run, serves: false } }],
  };

  it.each([
    ['missing', 'is not an app of this workbench'],
    ['many', 'has many instances, so it has no url'],
    ['quiet', 'serves nothing when run as "default", so it has no url'],
  ])('refuses a reference to %s', (target, problem) => {
    const env = { URL: { _tag: 'Reference', app: target, of: 'url' } };
    const taker = { ...one, ways: [{ ...way, env }] };
    expect(() => decode({ apps: { many, quiet, taker } })).toThrow(problem);
  });

  it.each([
    ['cloud', 'https://cloud.test', 'is not a route'],
    ['/', 'https://cloud.test', 'is not a route'],
    ['/cloud/', 'https://cloud.test', 'is not a route'],
    ['/cloud', '/elsewhere', 'is not an address'],
    ['/cloud', { _tag: 'Reference', app: 'one', of: 'port' }, 'not a port'],
    ['/cloud', { _tag: 'Reference', app: 'gone', of: 'url' }, 'is not an app'],
  ])('refuses the route %s to %j', (path, target, problem) => {
    const run = {
      _tag: 'StaticSite',
      files: 'dist',
      routes: { [path]: target },
    };
    const site = { ...one, ways: [{ ...way, run }] };
    expect(() => decode({ apps: { one, site } })).toThrow(problem);
  });

  it.each([
    ['an app name', { ...one, name: 'Todo List' }, 'is not a name'],
    ['a group name', { ...one, group: 'a.b' }, 'is not a name'],
    ['no ways', { ...one, ways: [] }, 'ways'],
    [
      'a whole URL as an address',
      {
        ...one,
        ways: [{ ...way, run: { ...way.run, address: 'https://a.b' } }],
      },
      'is not an address',
    ],
    [
      'an address that nothing serves',
      {
        ...one,
        ways: [{ ...way, run: { ...way.run, serves: false, address: 'a.b' } }],
      },
      'serves nothing has no address',
    ],
    [
      'one address for many instances',
      { ...many, ways: [{ ...way, run: { ...way.run, address: 'a.b' } }] },
      'cannot share one address',
    ],
    [
      'one data folder for many instances',
      { ...many, ways: [{ ...way, data: { _tag: 'Folder', folder: 'data' } }] },
      'cannot share one data folder',
    ],
    [
      'data given by env too',
      {
        ...one,
        ways: [
          { ...way, env: { HOME: '/x' }, data: { _tag: 'Env', env: 'HOME' } },
        ],
      },
      'is given by env too',
    ],
  ])('refuses %s', (_, wrong, problem) => {
    expect(() => decode({ apps: { wrong } })).toThrow(problem);
  });

  it('has Scenarios only for a group of its apps', () => {
    const scenariosOf = (group: string) =>
      workbench(
        { auth, connect: { cloud } },
        { scenarios: { [group]: 'scenarios' } },
      );
    expect(decode(scenariosOf('connect')).scenarios).toEqual({
      connect: 'scenarios',
    });
    expect(() => decode(scenariosOf('conect'))).toThrow(
      '"conect" is not a group of this workbench',
    );
  });
});
