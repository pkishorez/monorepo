import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { bucket, SITE } from '../../../tests/fixture.ts';
import {
  Catalog,
  catalogLayer,
  memoryBucket,
  newestFirst,
  packApp,
} from '../index.ts';

const shortTodos = (version: string) =>
  packApp({
    manifest: {
      id: 'todos',
      name: 'Todos',
      icon: 'check',
      description: '',
      version,
      needs: {},
    },
    files: { 'server.mjs': '', 'ui.mjs': '' },
  });

const inCatalog = <A>(work: Effect.Effect<A, never, Catalog>, from = bucket) =>
  Effect.runPromise(Effect.provide(work, catalogLayer(from, SITE)));

describe('the catalog', () => {
  it('lists each App with its versions, newest first', async () => {
    const apps = await inCatalog(Effect.flatMap(Catalog, ({ apps }) => apps));
    expect(apps.map(({ id }) => id)).toEqual(['todos']);
    expect(apps[0]!.versions.map(({ version }) => version)).toEqual([
      '3.0.0',
      '1.10.0',
      '1.0.0',
    ]);
  });

  it('counts a missing part of a version as 0', async () => {
    const versions = await Effect.runPromise(
      Effect.map(
        Effect.all([shortTodos('1.0'), shortTodos('1.0.1'), shortTodos('1')]),
        (packed) => memoryBucket(Object.assign({}, ...packed)),
      ),
    );
    const apps = await inCatalog(
      Effect.flatMap(Catalog, ({ apps }) => apps),
      versions,
    );
    expect(apps[0]!.versions.map(({ version }) => version)).toEqual([
      '1.0.1',
      '1.0',
      '1',
    ]);
    expect(newestFirst({ version: '1.0.1' }, { version: '1.0' })).toBeLessThan(
      0,
    );
    expect(newestFirst({ version: '1.0' }, { version: '1.0.0' })).toBe(0);
  });

  it('leaves out an App whose id or version is not a plain one', async () => {
    const strange = (id: string, version: string) =>
      JSON.stringify({
        id,
        name: 'Strange',
        icon: 'check',
        description: '',
        version,
        needs: {},
        sha256: {},
      });
    const shelf = memoryBucket({
      'apps/todos/data/app.json': strange('todos', 'data'),
      'apps/todos/../app.json': strange('todos', '..'),
      'apps/Todos/1.0.0/app.json': strange('Todos', '1.0.0'),
    });
    expect(
      await inCatalog(
        Effect.flatMap(Catalog, ({ apps }) => apps),
        shelf,
      ),
    ).toEqual([]);
    expect(
      await inCatalog(
        Effect.flatMap(Catalog, ({ app }) => app('todos', 'data')),
        shelf,
      ),
    ).toBeNull();
    expect(
      await inCatalog(
        Effect.flatMap(Catalog, ({ file }) => file('todos', '..', 'app.json')),
        shelf,
      ),
    ).toBeNull();
  });

  it('gives a version with the SHA-256 of each file', async () => {
    const todos = await inCatalog(
      Effect.flatMap(Catalog, ({ app }) => app('todos', '1.0.0')),
    );
    expect(todos?.sha256['server.mjs']).toMatch(/^[0-9a-f]{64}$/);
    expect(
      await inCatalog(
        Effect.flatMap(Catalog, ({ app }) => app('todos', '9.9.9')),
      ),
    ).toBeNull();
  });

  it('leaves out a manifest that does not say where it is kept', async () => {
    const misplaced = memoryBucket({
      'apps/todos/1.0.0/app.json': JSON.stringify({
        id: 'todos',
        name: 'Todos',
        icon: 'check',
        description: '',
        version: '2.0.0',
        needs: {},
        sha256: {},
      }),
      'apps/broken/1.0.0/app.json': 'not json',
    });
    expect(
      await inCatalog(
        Effect.flatMap(Catalog, ({ apps }) => apps),
        misplaced,
      ),
    ).toEqual([]);
  });

  it('opens only the three files an App has', async () => {
    const opened = (name: string) =>
      inCatalog(
        Effect.flatMap(Catalog, ({ file }) => file('todos', '1.0.0', name)),
      );
    expect((await opened('server.mjs'))?.contentType).toBe('text/javascript');
    expect(await opened('secrets.txt')).toBeNull();
  });

  it('gives where app.json and server.mjs are, each with its SHA-256', async () => {
    const release = await inCatalog(
      Effect.flatMap(Catalog, ({ release }) => release('todos', '1.0.0')),
    );
    expect(release?.manifest.url).toBe(
      'https://cloud.test/apps/todos/1.0.0/app.json',
    );
    expect(release?.manifest.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(release?.server.url).toBe(
      'https://cloud.test/apps/todos/1.0.0/server.mjs',
    );
    expect(release?.server.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});
