import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/ui';
import {
  type ReleaseList,
  releaseAssetOf,
  releaseVersion,
} from '@kestack/connect-protocol/releases';
import { TodosPlugin } from '../../../plugins/todos/src/plugin.ts';
import {
  copyOfTodos,
  door,
  inUi,
  makeWorld,
  pluginOrigin,
  ready,
  releaseListIn,
  rewrite,
  type World,
} from '../world.ts';

interface Built {
  readonly out: string;
  readonly list: ReleaseList;
  readonly hash: string;
  readonly version: string;
}

let world: World;
let first: Built;
let second: Built;
let computer: string;

const ABOUT = 'A short list of to-dos kept on each Computer';
const NEW_ABOUT = 'The to-dos each Computer keeps';

const released = async (plugins: string, out: string): Promise<Built> => {
  const made = await world.keConnect([
    'releases',
    plugins,
    '--out',
    out,
    '--base-url',
    '/releases',
  ]);
  if (made.code !== 0) throw new Error(made.output);
  const list = releaseListIn(out);
  const from = list[0]!.from;
  if (list.length !== 1 || from._tag !== 'Archive')
    throw new Error(`not one archive: ${JSON.stringify(list)}`);
  return { out, list, hash: from.hash, version: releaseVersion(from.hash) };
};

const todosOn = (id: string) => Plugin.client(TodosPlugin).on(id);

const titles = async (id: string) =>
  (await inUi(world, 'todos')(todosOn(id).list_todos())).todos.map(
    ({ title }) => title,
  );

const keptAbout = (version: string) =>
  (
    JSON.parse(
      readFileSync(
        join(world.home, 'packages', 'todos', version, 'plugin.json'),
        'utf8',
      ),
    ) as { readonly about: string }
  ).about;

beforeAll(async () => {
  world = await makeWorld('release', { releases: [] });
  const plugins = mkdtempSync(join(world.home, 'plugins-'));
  const todos = copyOfTodos(plugins);
  first = await released(plugins, join(world.home, 'first'));
  rewrite(todos, ABOUT, NEW_ABOUT);
  second = await released(plugins, join(world.home, 'second'));
  world.deploy({ releases: first.list, assets: first.out });
  vi.stubGlobal('location', { href: `${pluginOrigin('todos')}/` });
}, 120_000);

afterAll(async () => {
  vi.unstubAllGlobals();
  await world.close();
});

describe('an official Plugin, from its archive on Cloud to a Computer', () => {
  it('is downloaded from Cloud, checked against its hash and run at that Version', async () => {
    expect(second.hash).not.toBe(first.hash);
    expect(first.list[0]?.from).toMatchObject({
      url: `/releases/${releaseAssetOf('todos', first.hash)}`,
    });
    await world.computer('release', { heartbeatEvery: 1000 });
    ({ id: computer } = await world.connection());
    expect(await world.hub((hub) => hub.Releases())).toEqual([
      expect.objectContaining({ name: 'todos', version: first.version }),
    ]);

    await world.hub((hub) =>
      hub.Install({ id: computer, plugin: 'todos', runner: 'process' }),
    );
    const running = await world.connection(ready('todos'), 60_000);
    expect(
      running.plugins.find(({ plugin }) => plugin === 'todos'),
    ).toMatchObject({ version: first.version, update: null });
    expect(keptAbout(first.version)).toContain(ABOUT);

    const milk = await inUi(
      world,
      'todos',
    )(todosOn(computer).add_todo({ title: 'Buy milk' }));
    expect(milk).toMatchObject({ title: 'Buy milk', done: false });
    expect(await titles(computer)).toEqual(['Buy milk']);
  }, 90_000);

  it('moves to the next release at a Heartbeat after a deploy, and keeps its data', async () => {
    world.deploy({ releases: second.list, assets: second.out });
    expect(await world.hub((hub) => hub.Releases())).toEqual([
      expect.objectContaining({ name: 'todos', version: second.version }),
    ]);

    const moved = await world.connection(
      ready('todos', second.version),
      60_000,
    );
    expect(moved.id).toBe(computer);
    expect(
      moved.plugins.find(({ plugin }) => plugin === 'todos'),
    ).toMatchObject({ version: second.version, update: null });
    expect(keptAbout(second.version)).toContain(NEW_ABOUT);
    expect(await titles(computer)).toEqual(['Buy milk']);
  }, 90_000);

  it('refuses an archive that is not the one its Cloud lists, and runs nothing of it', async () => {
    const other = await makeWorld('tampered', { releases: [] });
    try {
      const assets = join(other.home, 'assets');
      mkdirSync(assets);
      copyFileSync(
        join(second.out, releaseAssetOf('todos', second.hash)),
        join(assets, releaseAssetOf('todos', first.hash)),
      );
      other.deploy({ releases: first.list, assets });
      const { own } = await other.computer('tampered');
      const { id } = await other.connection();
      await other.hub((hub) =>
        hub.Install({ id, plugin: 'todos', runner: 'process' }),
      );

      const refused = await other.connection(
        (connection) =>
          connection.plugins.some(
            (each) => each.plugin === 'todos' && each.status?._tag === 'Failed',
          ),
        60_000,
      );
      const todos = refused.plugins.find(({ plugin }) => plugin === 'todos')!;
      expect(todos.version).toBeNull();
      expect(todos.status).toMatchObject({
        _tag: 'Failed',
        why: expect.stringContaining(
          `holds ${second.hash}, not the ${first.hash} this Cloud lists for todos`,
        ),
      });
      expect(existsSync(join(other.home, 'packages', 'todos'))).toBe(false);
      expect(existsSync(join(own.plugins, 'todos'))).toBe(false);
      const called = await door(other, 'todos', `/c/${id}/rpc`, {
        method: 'POST',
        body: JSON.stringify({
          _tag: 'Request',
          id: '1',
          tag: 'list_todos',
          payload: {},
          headers: [],
        }),
      });
      expect(called.ok).toBe(false);
    } finally {
      await other.close();
    }
  }, 90_000);
});
