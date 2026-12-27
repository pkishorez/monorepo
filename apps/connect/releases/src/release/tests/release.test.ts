import { describe, expect, it } from 'vitest';
import { changesBetween } from '../index.ts';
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
  connect: { readonly server: string; readonly ui: string },
  ...apps: Release['apps']
): Release => ({ connect: { number: 1, launcher: 1, ...connect }, apps });

const before = release(
  { server: 'a', ui: 'a' },
  app('todos', 'a', 'a'),
  app('library', 'a', 'a'),
);

describe('what an update changes, and restarts', () => {
  it('is nothing when only an App the User does not have changed', () => {
    const after = release(before.connect, app('todos', 'b', 'b'));
    expect(changesBetween(before, after, ['library'], ['library'])).toBeNull();
  });

  it('is a new App, which restarts nothing', () => {
    const after = release(
      before.connect,
      ...before.apps,
      app('notes', 'a', 'a'),
    );
    expect(changesBetween(before, after, ['todos'], ['todos'])).toEqual({
      changed: ['notes'],
      restarts: [],
    });
  });

  it('is one App when only it changed', () => {
    const after = release(
      before.connect,
      app('todos', 'b', 'a'),
      app('library', 'a', 'b'),
    );
    expect(
      changesBetween(before, after, ['todos', 'library'], ['todos', 'library']),
    ).toEqual({
      changed: ['todos', 'library'],
      restarts: ['todos'],
    });
  });

  it('is every App when the Connect server changed', () => {
    const after = release({ server: 'b', ui: 'a' }, ...before.apps);
    expect(changesBetween(before, after, ['todos'], ['todos'])).toEqual({
      changed: ['Connect'],
      restarts: ['Connect', 'todos'],
    });
  });

  it('restarts no App that is stopped', () => {
    const one = release(before.connect, app('todos', 'b', 'a'));
    expect(changesBetween(before, one, ['todos'], [])).toEqual({
      changed: ['todos'],
      restarts: [],
    });
    const all = release({ server: 'b', ui: 'a' }, ...before.apps);
    expect(
      changesBetween(before, all, ['todos', 'library'], ['library']),
    ).toEqual({
      changed: ['Connect'],
      restarts: ['Connect', 'library'],
    });
  });

  it('restarts nothing when only the screens changed', () => {
    const after = release({ server: 'a', ui: 'b' }, ...before.apps);
    expect(changesBetween(before, after, ['todos'], ['todos'])).toEqual({
      changed: ['Connect'],
      restarts: [],
    });
  });
});
