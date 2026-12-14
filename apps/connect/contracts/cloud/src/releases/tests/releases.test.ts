import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { contentHash } from '@kestack/connect-plugin-contract/package';
import {
  officialAppOf,
  type Release,
  releaseAssetOf,
  releaseOf,
  releaseTagOf,
  sourceOfRelease,
  unloggedLine,
} from '../index.js';

const HASH = 'ab'.repeat(32);

const OTHER = 'cd'.repeat(32);

const archived: Release = {
  name: 'todos',
  title: 'Todos',
  about: 'A short list of to-dos.',
  note: 'Sorts done to-dos last.',
  builtAt: 1_700_000_000_000,
  from: { _tag: 'Archive', url: 'https://example.com/todos.tgz', hash: HASH },
};

const fromFolder: Release = {
  ...archived,
  builtAt: null,
  from: { _tag: 'Folder', path: '/repo/plugins/todos' },
};

const bytes = (text: string) => new TextEncoder().encode(text);

const hashOf = (files: ReadonlyArray<readonly [string, string]>) =>
  Effect.runPromise(
    contentHash(new Map(files.map(([path, text]) => [path, bytes(text)]))),
  );

describe('a release', () => {
  it('shows the permissions it asks for, and none when it names none', () => {
    const permissions = { keys: ['openrouter'], agents: true };
    expect(officialAppOf({ ...archived, permissions }).permissions).toEqual(
      permissions,
    );
    expect(officialAppOf(archived)).not.toHaveProperty('permissions');
  });

  it('tells a Computer where to take an archive from', () => {
    expect(sourceOfRelease(archived)).toEqual({
      _tag: 'Release',
      plugin: 'todos',
      url: 'https://example.com/todos.tgz',
      hash: HASH,
    });
  });

  it('tells a Computer to build a folder on a dev machine', () => {
    expect(sourceOfRelease(fromFolder)).toEqual({
      _tag: 'Folder',
      path: '/repo/plugins/todos',
    });
  });

  it('is named by the start of its hash', () => {
    expect(releaseAssetOf('todos', HASH)).toBe('todos-abababababab.tgz');
    expect(releaseTagOf('todos', HASH)).toBe('todos@abababababab');
    expect(officialAppOf(archived).version).toBe('abababababab');
    expect(officialAppOf(fromFolder).version).toBeNull();
  });

  it('is found on the list by its name', () => {
    expect(releaseOf([archived], 'todos')).toBe(archived);
    expect(releaseOf([archived], 'library')).toBeNull();
  });
});

describe('a content hash', () => {
  it('is the same whatever order the files come in', async () => {
    expect(
      await hashOf([
        ['ui.mjs', 'ui'],
        ['server.mjs', 'server'],
      ]),
    ).toBe(
      await hashOf([
        ['server.mjs', 'server'],
        ['ui.mjs', 'ui'],
      ]),
    );
  });

  it('changes with a file, its name, or one more file', async () => {
    const base = await hashOf([['server.mjs', 'server']]);
    expect(await hashOf([['server.mjs', 'changed']])).not.toBe(base);
    expect(await hashOf([['other.mjs', 'server']])).not.toBe(base);
    expect(
      await hashOf([
        ['server.mjs', 'server'],
        ['assets/a.js', 'a'],
      ]),
    ).not.toBe(base);
  });
});

describe('a release log', () => {
  const logged = { hash: HASH, note: 'First release.', date: '2026-12-12' };

  it('is up to date when it ends at what the app builds to', () => {
    expect(unloggedLine('todos', HASH, [logged])).toBeNull();
  });

  it('says so when the app changed since its last release', () => {
    expect(unloggedLine('todos', OTHER, [logged])).toContain(
      'changed since its last release',
    );
  });

  it('says so when the app was never released', () => {
    expect(unloggedLine('todos', HASH, [])).toContain('has no release yet');
  });
});
