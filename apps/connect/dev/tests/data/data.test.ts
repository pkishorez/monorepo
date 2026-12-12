import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cliBuild } from '../../../cli/src/services/releases/real/folder.ts';
import {
  CONNECT,
  credentialOf,
  makeWorld,
  mcp,
  ready,
  TODOS_FOLDER,
  todosFrom,
  type World,
} from '../world.ts';

type Variant = 'first' | 'breaking' | 'safe';

let world: World;
let credential: string;
let computer: string;
let plugins: string;
const source = { folder: '' };
const variants = new Map<Variant, string>();

const MCP = `${CONNECT}/mcp`;

const sha256 = (text: string) =>
  createHash('sha256').update(text).digest('hex');

const variantOf = (built: string, name: Variant, tables: string | null) => {
  const folder = join(world.home, 'variants', name);
  cpSync(built, folder, { recursive: true });
  if (tables !== null) {
    writeFileSync(join(folder, 'tables.json'), tables);
    const manifest = JSON.parse(
      readFileSync(join(folder, 'plugin.json'), 'utf8'),
    ) as { files: Record<string, string> };
    manifest.files['tables.json'] = sha256(tables);
    writeFileSync(join(folder, 'plugin.json'), JSON.stringify(manifest));
  }
  variants.set(name, folder);
};

const publish = (variant: Variant) =>
  writeFileSync(join(source.folder, 'variant'), variant);

const built = (folder: string) =>
  Effect.sync(() => {
    const variant = readFileSync(join(folder, 'variant'), 'utf8') as Variant;
    return variants.get(variant)!;
  });

const todosOf = (plugin: string) =>
  world
    .connection()
    .then((connection) =>
      connection.plugins.find((each) => each.plugin === plugin)!,
    );

const call = async (name: string, args: Record<string, unknown> = {}) =>
  (
    (await (
      await mcp(world, MCP, credential, {
        method: 'tools/call',
        params: {
          name: `todos__${name}`,
          arguments: { ...args, computer },
        },
      })
    ).json()) as {
      result: { structuredContent?: { todos?: ReadonlyArray<unknown> } };
    }
  ).result;

const titles = async () =>
  ((await call('list_todos')).structuredContent?.todos ?? []).map(
    (todo) => (todo as { title: string }).title,
  );

beforeAll(async () => {
  world = await makeWorld('data');
  const out = await Effect.runPromise(cliBuild(TODOS_FOLDER));
  variantOf(out, 'first', null);
  variantOf(out, 'breaking', '[]\n');
  variantOf(out, 'safe', null);
  source.folder = join(mkdtempSync(join(world.home, 'source-')), 'todos');
  mkdirSync(source.folder);
  publish('first');
  world.deploy({ releases: [todosFrom(source.folder)] });
  ({
    own: { plugins },
  } = await world.computer('data', { build: built }));
  ({ id: computer } = await world.connection());
  await world.hub((hub) =>
    hub.Install({ id: computer, plugin: 'todos', runner: 'process' }),
  );
  credential = await credentialOf(world, 'todos');
}, 180_000);

afterAll(() => world.close());

describe('a new Version and the data a Computer keeps', () => {
  it('keeps the old Version running when the new one would break its tables, forces it on request, and takes a safe one', async () => {
    const first = await world.connection(ready('todos'), 120_000);
    const firstVersion = (await todosOf('todos')).version!;
    expect(firstVersion).toMatch(/^local-/);
    await call('add_todo', { title: 'Buy milk' });
    expect(await titles()).toEqual(['Buy milk']);

    publish('breaking');
    const held = await world.connection((connection) =>
      connection.plugins.some(
        (each) => each.plugin === 'todos' && each.update !== null,
      ),
    );
    const todos = held.plugins.find((each) => each.plugin === 'todos')!;
    expect(todos.version).toBe(firstVersion);
    expect(todos.status?._tag).toBe('Ready');
    expect(todos.update).toContain('not taken');
    expect(todos.update).toContain('ke-connect update todos --force');
    expect(await titles()).toEqual(['Buy milk']);

    const listed = await world.keConnect(['plugins', '--name', 'data']);
    expect(listed.output).toContain('update:');

    const forced = await world.keConnect([
      'update',
      'todos',
      '--force',
      '--yes',
      '--name',
      'data',
    ]);
    expect(forced.code).toBe(0);
    expect(forced.output).toContain('Forced');
    const fresh = await world.connection(
      (connection) =>
        ready('todos')(connection) &&
        connection.plugins.some(
          (each) => each.plugin === 'todos' && each.version !== firstVersion,
        ),
    );
    const freshVersion = fresh.plugins.find(
      (each) => each.plugin === 'todos',
    )!.version!;
    const data = join(plugins, 'todos', 'data');
    expect(existsSync(join(data, `plugin.${firstVersion}.db`))).toBe(true);
    expect(readdirSync(data)).toContain('plugin.db');
    expect(await titles()).toEqual([]);
    await call('add_todo', { title: 'Start again' });

    publish('safe');
    const safe = await world.connection(
      (connection) =>
        ready('todos')(connection) &&
        connection.plugins.some(
          (each) =>
            each.plugin === 'todos' &&
            each.version !== freshVersion &&
            each.version !== firstVersion &&
            each.update === null,
        ),
    );
    expect(safe.id).toBe(first.id);
    expect(await titles()).toEqual(['Start again']);
    expect(existsSync(join(data, `plugin.${firstVersion}.db`))).toBe(true);
  }, 240_000);
});
