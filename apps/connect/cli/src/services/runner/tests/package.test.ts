import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, folder } from '../../../tests/fixtures/folders.js';
import { moveDefaults, take } from '../real/defaults.js';

afterEach(cleanUp);

const write = (root: string, path: string, text: string) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};

const read = (root: string, path: string) =>
  readFileSync(join(root, path), 'utf8');

const listed = (root: string, path: string) =>
  readdirSync(join(root, path)).sort();

const release = (cache: string, plugin: string, version: string) => {
  write(cache, `${plugin}/${version}/plugin.json`, `{"v":"${version}"}`);
  write(
    cache,
    `${plugin}/${version}/server.mjs`,
    `export const v = '${version}'`,
  );
};

const homeOf = (root: string, plugin: string) => {
  const at = join(root, 'plugins', plugin);
  return { folder: at, data: join(at, 'data'), log: join(at, 'plugin.log') };
};

describe('the one-time move of each running Release into package/', () => {
  it('copies the Release it ran, keeping the cache and every other file', () => {
    const home = folder();
    const cache = folder();
    release(cache, 'todos', '1.0.0');
    write(home, 'plugins/todos/version', '1.0.0\n');
    write(home, 'plugins/todos/data/todos.db', 'rows');
    write(home, 'plugins/todos/plugin.log', 'started');
    const moved = Effect.runSync(moveDefaults(cache)(home));
    expect(moved.packages).toEqual(['todos/package']);
    expect(listed(home, 'plugins/todos')).toEqual([
      'data',
      'package',
      'plugin.log',
      'version',
    ]);
    expect(read(home, 'plugins/todos/package/server.mjs')).toContain('1.0.0');
    expect(read(home, 'plugins/todos/data/todos.db')).toBe('rows');
    expect(read(home, 'plugins/todos/plugin.log')).toBe('started');
    expect(existsSync(join(cache, 'todos/1.0.0/server.mjs'))).toBe(true);
  });

  it('never touches data/, even a data/ that looks like a Release', () => {
    const home = folder();
    const cache = folder();
    release(cache, 'notes', '2.0.0');
    write(home, 'plugins/notes/version', '2.0.0');
    write(home, 'plugins/notes/data/plugin.json', 'mine');
    Effect.runSync(moveDefaults(cache)(home));
    expect(listed(home, 'plugins/notes/data')).toEqual(['plugin.json']);
    expect(read(home, 'plugins/notes/data/plugin.json')).toBe('mine');
  });

  it('skips a Plugin with no mark, no cached Release, or a package/ already', () => {
    const home = folder();
    const cache = folder();
    release(cache, 'kept', '1.0.0');
    write(home, 'plugins/unmarked/data/a.db', 'a');
    write(home, 'plugins/gone/version', '9.9.9');
    write(home, 'plugins/kept/version', '1.0.0');
    write(home, 'plugins/kept/package/plugin.json', 'newer');
    const moved = Effect.runSync(moveDefaults(cache)(home));
    expect(moved.packages).toEqual([]);
    expect(read(home, 'plugins/kept/package/plugin.json')).toBe('newer');
    expect(existsSync(join(home, 'plugins/gone/package'))).toBe(false);
    expect(existsSync(join(home, 'plugins/unmarked/package'))).toBe(false);
  });

  it('does nothing the second time', () => {
    const home = folder();
    const cache = folder();
    release(cache, 'todos', '1.0.0');
    write(home, 'plugins/todos/version', '1.0.0');
    Effect.runSync(moveDefaults(cache)(home));
    expect(Effect.runSync(moveDefaults(cache)(home)).packages).toEqual([]);
  });
});

describe('taking a Release into package/ before it runs', () => {
  it('copies it in, then swaps it for the next Release', () => {
    const root = folder();
    const cache = folder();
    release(cache, 'todos', '1.0.0');
    release(cache, 'todos', '1.1.0');
    const home = homeOf(root, 'todos');
    write(root, 'plugins/todos/data/todos.db', 'rows');
    const first = Effect.runSync(
      take({ home, from: join(cache, 'todos/1.0.0') }),
    );
    expect(first).toBe(join(home.folder, 'package'));
    expect(read(first, 'server.mjs')).toContain('1.0.0');
    Effect.runSync(take({ home, from: join(cache, 'todos/1.1.0') }));
    expect(read(first, 'server.mjs')).toContain('1.1.0');
    expect(listed(root, 'plugins/todos')).toEqual(['data', 'package']);
    expect(read(root, 'plugins/todos/data/todos.db')).toBe('rows');
  });

  it('leaves package/ alone when it holds the same Release', () => {
    const root = folder();
    const cache = folder();
    release(cache, 'todos', '1.0.0');
    const home = homeOf(root, 'todos');
    Effect.runSync(take({ home, from: join(cache, 'todos/1.0.0') }));
    write(root, 'plugins/todos/package/extra.txt', 'still here');
    Effect.runSync(take({ home, from: join(cache, 'todos/1.0.0') }));
    expect(read(root, 'plugins/todos/package/extra.txt')).toBe('still here');
  });
});
