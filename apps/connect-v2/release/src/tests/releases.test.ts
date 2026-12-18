import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import { describe, expect, it } from 'vitest';
import {
  checkReleases,
  type Contracts,
  dependsOnIn,
  fits,
  nextRelease,
  Releases,
} from '../index.ts';
import { readLive } from '../live.ts';

const SetStatus = Rpc.make('SetStatus', { payload: { text: Schema.String } });
const SetState = Rpc.make('SetState', { payload: { text: Schema.String } });
const Folder = Rpc.make('Folder', { success: Schema.String });
const Theme = Rpc.make('Theme', { success: Schema.String });
const Latest = Rpc.make('Latest', { success: Schema.String });
const Token = Rpc.make('Token', { success: Schema.String });
const Check = Rpc.make('Check', { success: Schema.Boolean });
const Wanted = Rpc.make('Wanted', { success: Schema.String });

const cloud = { server: captureContract(RpcGroup.make(Wanted)) };
const latest = { launcher: captureContract(RpcGroup.make(Latest)) };
const launcher = { server: captureContract(RpcGroup.make(Token)) };
const connect = {
  server: captureContract(RpcGroup.make(SetStatus)),
  ui: captureContract(RpcGroup.make(Theme)),
};
const withFolder = {
  ...connect,
  server: captureContract(RpcGroup.make(SetStatus, Folder)),
};
const renamed = {
  ...connect,
  server: captureContract(RpcGroup.make(SetState)),
};

const release = (
  live: Releases,
  here: Releases,
  name: string,
  contracts: Contracts = here[name]?.contracts ?? {},
): Releases => ({
  ...here,
  [name]: {
    contracts,
    releases: [
      ...(live[name]?.releases ?? []),
      nextRelease({
        live: live[name],
        contracts,
        dependsOn: dependsOnIn(name, here),
        why: 'A reason',
        date: '2026-12-18',
      }),
    ],
  },
});

const first = [
  ['cloud-launcher', latest],
  ['cloud-connect', cloud],
  ['launcher', launcher],
  ['connect', connect],
  ['todos', {}],
] as const;

const live = first.reduce<Releases>(
  (here, [name, contracts]) => release({}, here, name, contracts),
  {},
);

const newest = (releases: Releases, name: string) =>
  releases[name]!.releases.at(-1)!;

const edit = (releases: Releases, name: string, change: object): Releases => ({
  ...releases,
  [name]: {
    ...releases[name]!,
    releases: releases[name]!.releases.map((entry, at, all) =>
      at === all.length - 1 ? { ...entry, ...change } : entry,
    ),
  },
});

const clean = { problems: [], breaks: [] };

describe('the number', () => {
  it('starts at 1.0.0, and depends on what it calls', () => {
    expect(newest(live, 'cloud-connect')).toMatchObject({
      version: '1.0.0',
      dependsOn: {},
      changes: [],
    });
    expect(newest(live, 'connect').dependsOn).toEqual({
      'cloud-connect': '1.0.x',
      launcher: '1.0.x',
    });
    expect(newest(live, 'todos').contract).toBeUndefined();
    expect(checkReleases({}, live)).toEqual(clean);
  });

  it('is a patch when no contract changed', () => {
    const here = release(live, live, 'connect');
    expect(newest(here, 'connect').version).toBe('1.0.1');
    expect(checkReleases(live, here)).toEqual(clean);
  });

  it('is a minor when a call was added, and apps stay as they are', () => {
    const here = release(live, live, 'connect', withFolder);
    expect(newest(here, 'connect').version).toBe('1.1.0');
    expect(checkReleases(live, here)).toEqual(clean);
  });

  it('is a major when a call was removed, and every app follows', () => {
    const broken = release(live, live, 'connect', renamed);
    expect(newest(broken, 'connect')).toMatchObject({
      version: '2.0.0',
      changes: [
        {
          impact: 'minor',
          where: 'server.SetState',
          what: 'a new call',
        },
        {
          impact: 'major',
          where: 'server.SetStatus',
          what: 'the call was removed',
        },
      ],
    });
    expect(checkReleases(live, broken).problems).toEqual([
      'todos: 1.0.0 depends on connect 1.0.x, and connect is now 2.0.0: release todos too',
    ]);
    const here = release(live, broken, 'todos');
    expect(newest(here, 'todos')).toMatchObject({
      version: '1.0.1',
      dependsOn: { connect: '2.0.x' },
    });
    expect(checkReleases(live, here)).toEqual({
      problems: [],
      breaks: ['connect: server.SetStatus: the call was removed (major)'],
    });
  });

  it('is a major when a whole contract is removed', () => {
    const { ui: _ui, ...server } = connect;
    expect(
      newest(release(live, live, 'connect', server), 'connect').version,
    ).toBe('2.0.0');
  });
});

describe('the check', () => {
  it('refuses a live entry that was changed', () => {
    const here = edit(live, 'connect', { why: 'Another reason' });
    expect(checkReleases(live, here).problems).toEqual([
      'connect: 1.0.0 is live, and its entry was changed or removed',
    ]);
  });

  it('refuses a live layer with no file', () => {
    const { todos: _todos, ...here } = live;
    expect(checkReleases(live, here).problems).toEqual([
      'todos: it is live, and its releases file is gone',
    ]);
  });

  it('refuses a break called a patch, and still counts it as a break', () => {
    const here = edit(release(live, live, 'connect', renamed), 'connect', {
      version: '1.0.1',
      changes: [],
    });
    expect(checkReleases(live, here)).toEqual({
      problems: [
        'connect: 1.0.1 says "version" is "1.0.1", and it should be "2.0.0"',
        expect.stringContaining(
          'connect: 1.0.1 says "changes" is [], and it should be [{',
        ),
      ],
      breaks: ['connect: server.SetStatus: the call was removed (major)'],
    });
  });

  it('refuses a contract changed with no entry', () => {
    const here = {
      ...live,
      connect: { ...live['connect']!, contracts: withFolder },
    };
    expect(checkReleases(live, here).problems).toEqual([
      'connect: its contract changed with no entry: server.Folder: a new call (minor)',
    ]);
  });

  it('refuses a contract changed after its entry was written', () => {
    const released = release(live, live, 'connect', withFolder);
    const here = {
      ...released,
      connect: {
        ...released['connect']!,
        contracts: {
          ...withFolder,
          ui: captureContract(RpcGroup.make(Theme, Folder)),
        },
      },
    };
    expect(checkReleases(live, here).problems).toEqual([
      expect.stringContaining('"changes"'),
      expect.stringContaining('its contract changed after 1.1.0 was written'),
    ]);
  });

  it('refuses two new entries at once', () => {
    const once = release(live, live, 'todos');
    const twice = release(once, once, 'todos');
    expect(checkReleases(live, twice).problems).toEqual([
      'todos: it adds more than one entry at once',
    ]);
  });

  it('refuses an app with no Connect release under it', () => {
    const here = release({}, {}, 'todos', {});
    expect(checkReleases({}, here).problems).toEqual([
      'todos: connect has no release for it to depend on',
    ]);
  });
});

describe('a contract a Launcher relies on', () => {
  const changed = (name: string, contracts: Contracts) =>
    checkReleases(live, release(live, live, name, contracts)).problems.filter(
      (line) => line.startsWith(`${name}:`),
    );

  it.each([
    ['removed', []],
    ['changed', [Rpc.make('Token', { success: Schema.Boolean })]],
  ])('never has a call %s, even with a right entry', (_, calls) => {
    expect(
      changed('launcher', { server: captureContract(RpcGroup.make(...calls)) }),
    ).toEqual([
      'launcher: server.Token changed, and installed Launchers rely on it: put it back, and add a new call instead',
    ]);
  });

  it("holds for Cloud's side too", () => {
    expect(changed('cloud-launcher', {})).toHaveLength(1);
  });

  it('may gain a call, and Connect still runs on every Launcher', () => {
    const added = release(live, live, 'launcher', {
      server: captureContract(RpcGroup.make(Token, Check)),
    });
    const here = release(live, added, 'connect');
    expect(newest(here, 'launcher').version).toBe('1.1.0');
    expect(newest(here, 'connect').dependsOn['launcher']).toBe('1.0.x');
    expect(checkReleases(live, here)).toEqual(clean);
  });
});

describe('a break in Cloud', () => {
  it('stops at Connect, and never reaches an app', () => {
    const broken = release(live, live, 'cloud-connect', {
      server: captureContract(RpcGroup.make(Theme)),
    });
    expect(checkReleases(live, broken).problems).toEqual([
      'connect: 1.0.0 depends on cloud-connect 1.0.x, and cloud-connect is now 2.0.0: release connect too',
    ]);
    const here = release(live, broken, 'connect');
    expect(newest(here, 'connect').version).toBe('1.0.1');
    expect(checkReleases(live, here).problems).toEqual([]);
  });
});

describe('what is live', () => {
  const served = (value: string) =>
    `data:application/json,${encodeURIComponent(value)}`;

  it('is nothing before the first deploy', async () => {
    expect(await readLive(null)).toEqual({});
  });

  it('is read from the served file', async () => {
    expect(await readLive(served(JSON.stringify(live)))).toEqual(live);
  });

  it('is never taken as nothing when it cannot be read', async () => {
    await expect(readLive(served('{"connect":1}'))).rejects.toThrow();
    await expect(readLive(served('gone'))).rejects.toThrow();
  });
});

describe('fits', () => {
  it.each([
    ['2.4.x', '2.4.9', true],
    ['2.4.x', '2.10.0', true],
    ['2.5.x', '2.4.9', false],
    ['2.4.x', '3.4.0', false],
    ['3.0.x', '2.9.0', false],
  ])('depends on %s, running %s: %s', (dependsOn, above, expected) => {
    expect(fits(dependsOn, above)).toBe(expected);
  });
});

describe('releases.json', () => {
  const read = Schema.decodeUnknownSync(Schema.fromJsonString(Releases));

  it('reads back as it was written', () => {
    expect(read(JSON.stringify(live))).toEqual(live);
  });

  it('refuses an entry with no reason', () => {
    expect(() =>
      read(JSON.stringify(edit(live, 'todos', { why: '' }))),
    ).toThrow();
  });
});
