import { describe, expect, it } from 'vitest';
import { appsFor, hasNewConnect, restartsOfConnect } from '../index.ts';
import type { Release } from '../index.ts';

const app = (id: string, server: string, ui: string) => ({
  id,
  name: id,
  icon: 'list',
  description: '',
  connect: 1,
  server,
  ui,
});

const release = (
  connect: {
    readonly server: string;
    readonly ui: string;
    readonly number?: number;
  },
  ...apps: Release['apps']
): Release => ({ connect: { number: 1, launcher: 1, ...connect }, apps });

const TODOS = app('todos', 'a', 'a');

const LIBRARY = app('library', 'a', 'a');

const before = release({ server: 'a', ui: 'a' }, TODOS, LIBRARY);

const seen = (
  latest: Release,
  added: Release['apps'],
  running: ReadonlyArray<string> = added.map(({ id }) => id),
) => {
  const { now, afterUpdate } = appsFor({
    yours: before,
    latest,
    added,
    running,
  });
  return {
    now: now.map(({ id, server, update }) => [id, server, update]),
    afterUpdate: afterUpdate.map(({ id }) => id),
  };
};

describe('what an update of Connect changes', () => {
  it('is nothing when only an App changed', () => {
    const after = release(before.connect, app('todos', 'b', 'b'));
    expect(hasNewConnect(before, after)).toBe(false);
  });

  it('restarts every running App with a new Connect server', () => {
    const after = release({ server: 'b', ui: 'a' }, ...before.apps);
    expect(hasNewConnect(before, after)).toBe(true);
    expect(restartsOfConnect(before, after, [TODOS])).toEqual([
      'Connect',
      'todos',
    ]);
  });

  it('restarts only the running Apps whose server changed, when its own did not', () => {
    const after = release({ server: 'a', ui: 'b' }, app('todos', 'b', 'a'));
    expect(restartsOfConnect(before, after, [TODOS])).toEqual(['todos']);
    expect(restartsOfConnect(before, after, [])).toEqual([]);
  });

  it('restarts nothing when only the screens changed', () => {
    const after = release({ server: 'a', ui: 'b' }, ...before.apps);
    expect(hasNewConnect(before, after)).toBe(true);
    expect(restartsOfConnect(before, after, [TODOS])).toEqual([]);
  });
});

describe('the Apps of a User', () => {
  it('stay as they are, and each has its own update', () => {
    const after = release(
      before.connect,
      app('todos', 'b', 'a'),
      app('library', 'a', 'b'),
    );
    expect(seen(after, [TODOS, LIBRARY]).now).toEqual([
      ['library', 'a', { restarts: [] }],
      ['todos', 'a', { restarts: ['todos'] }],
    ]);
  });

  it('restart only where they run', () => {
    const after = release(before.connect, app('todos', 'b', 'a'));
    expect(seen(after, [TODOS], []).now).toEqual([
      ['todos', 'a', { restarts: [] }],
    ]);
  });

  it('are offered as the newest when they are on no Computer', () => {
    const after = release(
      before.connect,
      app('todos', 'b', 'b'),
      app('notes', 'a', 'a'),
    );
    expect(seen(after, [])).toEqual({
      now: [
        ['notes', 'a', null],
        ['todos', 'b', null],
      ],
      afterUpdate: [],
    });
  });

  it('wait for a Connect that can run the new ones', () => {
    const after = release(
      { server: 'b', ui: 'b', number: 2 },
      app('todos', 'b', 'b'),
      app('library', 'b', 'b'),
      app('notes', 'a', 'a'),
    );
    expect(seen(after, [TODOS])).toEqual({
      now: [
        ['library', 'a', null],
        ['todos', 'a', null],
      ],
      afterUpdate: ['notes'],
    });
  });

  it('are kept when a release drops them', () => {
    expect(seen(release(before.connect), [TODOS]).now).toEqual([
      ['todos', 'a', null],
    ]);
  });
});
