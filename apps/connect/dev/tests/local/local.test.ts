import { mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '../../../plugins/todos/src/plugin.ts';
import {
  copyOfTodos,
  door,
  inUi,
  makeWorld,
  pluginOrigin,
  ready,
  type World,
} from '../world.ts';

let world: World;
let one: string;
let two: string;
let folder: string;

const NAME = 'local-notes';

const rpcBody = JSON.stringify({
  _tag: 'Request',
  id: '1',
  tag: 'list_todos',
  payload: {},
  headers: [],
});

beforeAll(async () => {
  world = await makeWorld('local');
  folder = copyOfTodos(mkdtempSync(join(world.home, 'apps-')), NAME);
  await world.computer('one');
  ({ id: one } = await world.connection(() => true, 60_000, 'one'));
  await world.computer('two');
  ({ id: two } = await world.connection(() => true, 60_000, 'two'));
  vi.stubGlobal('location', { href: `${pluginOrigin(NAME)}/` });
}, 120_000);

afterAll(async () => {
  vi.unstubAllGlobals();
  await world.close();
});

describe('an app of your own, from a folder named local-', () => {
  it('runs on the Computer it was added from, and is off on every other', async () => {
    const added = await world.keConnect(['add', folder, '--name', 'one']);
    expect(added.output).toContain(
      `Added ${NAME} from ${folder}: it runs on this Computer`,
    );
    expect(added.code).toBe(0);
    expect(await world.hub((hub) => hub.PluginList())).toEqual([
      {
        name: NAME,
        source: { _tag: 'Folder', path: folder },
        official: false,
        off: [two],
      },
    ]);

    const here = await world.connection(ready(NAME), 120_000, 'one');
    expect(here.id).toBe(one);
    expect(here.plugins.find(({ plugin }) => plugin === NAME)?.version).toMatch(
      /^local-[a-f0-9]{12}$/,
    );
    const notes = Plugin.client(TodosPlugin).on(one);
    await inUi(world, NAME)(notes.add_todo({ title: 'Only here' }));
    expect(await inUi(world, NAME)(notes.list_todos())).toMatchObject({
      todos: [{ title: 'Only here' }],
    });

    const there = await world.connection(() => true, 60_000, 'two');
    expect(there.id).toBe(two);
    expect(there.plugins.find(({ plugin }) => plugin === NAME)).toMatchObject({
      on: false,
      version: null,
      status: null,
    });
    const refused = await door(world, NAME, `/c/${two}/rpc`, {
      method: 'POST',
      body: rpcBody,
    });
    expect(refused.ok).toBe(false);
  }, 180_000);

  it('refuses a folder whose name does not start with local-', async () => {
    const plain = join(mkdtempSync(join(world.home, 'apps-')), 'notes');
    mkdirSync(plain);
    const refused = await world.hub((hub) =>
      Effect.flip(hub.AddPlugin({ source: plain, computer: one })),
    );
    expect(refused).toMatchObject({ _tag: 'NotLocalName', name: 'notes' });

    const typed = await world.keConnect(['add', plain, '--name', 'one']);
    expect(typed.code).not.toBe(0);
    expect(typed.output).toContain('must start with local-');
    expect(
      (await world.hub((hub) => hub.PluginList())).map(({ name }) => name),
    ).toEqual([NAME]);
  });

  it('refuses a second Computer adding a folder of the same name', async () => {
    const same = join(mkdtempSync(join(world.home, 'apps-')), NAME);
    mkdirSync(same);
    const refused = await world.hub((hub) =>
      Effect.flip(hub.AddPlugin({ source: same, computer: two })),
    );
    expect(refused).toMatchObject({ _tag: 'PluginTaken', name: NAME });
    expect(await world.hub((hub) => hub.PluginList())).toEqual([
      expect.objectContaining({
        source: { _tag: 'Folder', path: folder },
        off: [two],
      }),
    ]);
  });
});
