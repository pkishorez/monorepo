import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { bucket, SITE } from '../../../tests/fixture.ts';
import { Catalog, catalogLayer, memoryBucket } from '../index.ts';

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

  it('says where each file is', async () => {
    expect(
      await inCatalog(
        Effect.map(Catalog, ({ url }) => url('todos', '1.0.0', 'server.mjs')),
      ),
    ).toBe('https://cloud.test/apps/todos/1.0.0/server.mjs');
  });
});
