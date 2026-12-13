import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, folder } from '../../../tests/fixtures/folders.js';
import { moveDefaults, take } from '../real/defaults.js';

afterEach(cleanUp);

const write = (home: string, path: string, text: string) => {
  const file = join(home, 'plugins', path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};

const read = (home: string, path: string) =>
  readFileSync(join(home, 'plugins', path), 'utf8');

const listed = (home: string, path: string) =>
  readdirSync(join(home, 'plugins', path)).sort();

const move = (home: string) =>
  Effect.runSync(moveDefaults(join(home, 'no-cache'))(home));

describe('moving the default Instance’s folder up into its Plugin’s', () => {
  it('moves its data and log up, then removes the empty folder', () => {
    const home = folder();
    write(home, 'todos/default/data/todos.db', 'rows');
    write(home, 'todos/default/plugin.log', 'started');
    expect(move(home)).toEqual({
      moved: ['todos/default/data', 'todos/default/plugin.log'],
      left: [],
      packages: [],
    });
    expect(listed(home, 'todos')).toEqual(['data', 'plugin.log']);
    expect(read(home, 'todos/data/todos.db')).toBe('rows');
    expect(read(home, 'todos/plugin.log')).toBe('started');
  });

  it('never moves onto what is there already, and never deletes', () => {
    const home = folder();
    write(home, 'todos/default/data/todos.db', 'old rows');
    write(home, 'todos/default/plugin.log', 'old log');
    write(home, 'todos/data/todos.db', 'new rows');
    expect(move(home)).toEqual({
      moved: ['todos/default/plugin.log'],
      left: [],
      packages: [],
    });
    expect(read(home, 'todos/data/todos.db')).toBe('new rows');
    expect(read(home, 'todos/default/data/todos.db')).toBe('old rows');
    expect(read(home, 'todos/plugin.log')).toBe('old log');
  });

  it('leaves every other Instance’s folder alone and names it', () => {
    const home = folder();
    write(home, 'todos/work/data/todos.db', 'work rows');
    write(home, 'notes/default/data/notes.db', 'notes');
    expect(move(home)).toEqual({
      moved: ['notes/default/data'],
      left: ['todos/work'],
      packages: [],
    });
    expect(read(home, 'todos/work/data/todos.db')).toBe('work rows');
  });

  it('does nothing the second time, or with no Plugins yet', () => {
    const home = folder();
    expect(move(home)).toEqual({ moved: [], left: [], packages: [] });
    write(home, 'todos/default/data/todos.db', 'rows');
    move(home);
    expect(move(home)).toEqual({ moved: [], left: [], packages: [] });
    expect(read(home, 'todos/data/todos.db')).toBe('rows');
  });
});

describe('taking a Release into its package folder', () => {
  it('clears a half-made package left by a crash, and never touches the data', () => {
    const home = folder();
    write(home, 'todos/data/todos.db', 'rows');
    write(home, 'todos/.package-12-34/server.mjs', 'half');
    write(home, 'todos/.package-56-78-old/server.mjs', 'old');
    write(home, 'cache/todos/0.0.2/plugin.json', '{"version":"0.0.2"}');
    const taken = Effect.runSync(
      take({
        home: {
          folder: join(home, 'plugins', 'todos'),
          data: join(home, 'plugins', 'todos', 'data'),
          log: join(home, 'plugins', 'todos', 'plugin.log'),
        },
        from: join(home, 'plugins', 'cache', 'todos', '0.0.2'),
      }),
    );
    expect(taken).toBe(join(home, 'plugins', 'todos', 'package'));
    expect(listed(home, 'todos')).toEqual(['data', 'package']);
    expect(read(home, 'todos/data/todos.db')).toBe('rows');
    expect(read(home, 'todos/package/plugin.json')).toBe('{"version":"0.0.2"}');
  });
});
