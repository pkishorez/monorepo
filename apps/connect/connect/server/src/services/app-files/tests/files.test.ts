import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { Folder } from '@kestack/cli-platform';
import { cliPlatform } from '@kestack/cli-platform/fake';
import { AppManifest } from '@kestack/connect-contracts/cloud/for-connect-server';
import { FakeWorld } from '@kestack/kabuki/fake';
import { AppFiles } from '../contract/index.ts';
import { appFilesLayer } from '../real/index.ts';

const release = (version: string) => ({
  id: 'todos',
  version,
  manifest: {
    id: 'todos',
    name: 'Todos',
    icon: 'icon.svg',
    description: 'Things to do',
    version,
    needs: { 'connect-server/for-app-server': '1.0' },
    sha256: { 'server.mjs': 'a'.repeat(64) },
  },
  server: {
    url: `https://apps.kestack.dev/todos/${version}/server.mjs`,
    sha256: 'a'.repeat(64),
  },
});

const withFiles = <A, E>(use: Effect.Effect<A, E, AppFiles | Folder>) => {
  const world = FakeWorld.make(cliPlatform);
  return Effect.runPromise(
    use.pipe(Effect.provide(Layer.provideMerge(appFilesLayer, world.layer))),
  );
};

const sorted = (versions: ReadonlyArray<{ id: string; version: string }>) =>
  versions.map(({ id, version }) => `${id}/${version}`).sort();

describe('app files', () => {
  it('installs each version of an App in a folder of its own, beside its data', async () => {
    const { first, again, manifest, scanned } = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        const first = yield* files.install(release('1.4.0'));
        const again = yield* files.install(release('1.4.0'));
        yield* files.install(release('1.5.0'));
        yield* files.dataFolder('todos');
        const manifest = yield* (yield* Folder).json(
          'apps/todos/1.4.0/app.json',
          {
            schema: AppManifest,
            default: release('0.0.0').manifest,
          },
        ).get;
        return { first, again, manifest, scanned: yield* files.scan };
      }),
    );
    expect(first).toMatch(/\/apps\/todos\/1\.4\.0\/server\.mjs$/);
    expect(again).toBe(first);
    expect(manifest).toEqual(release('1.4.0').manifest);
    expect(scanned.withData).toEqual(['todos']);
    expect(sorted(scanned.versions)).toEqual(['todos/1.4.0', 'todos/1.5.0']);
  });

  it('deletes one version, and keeps the data and every other version', async () => {
    const scanned = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        yield* files.install(release('1.4.0'));
        yield* files.install(release('1.5.0'));
        yield* files.dataFolder('todos');
        yield* files.removeVersion({ id: 'todos', version: '1.4.0' });
        return yield* files.scan;
      }),
    );
    expect(scanned.withData).toEqual(['todos']);
    expect(sorted(scanned.versions)).toEqual(['todos/1.5.0']);
  });

  it("deletes an App's data, and keeps its versions and every other App's data", async () => {
    const scanned = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        yield* files.install(release('1.4.0'));
        yield* files.dataFolder('todos');
        yield* files.dataFolder('notes');
        yield* files.removeData('todos');
        return yield* files.scan;
      }),
    );
    expect(scanned.withData).toEqual(['notes']);
    expect(sorted(scanned.versions)).toEqual(['todos/1.4.0']);
  });

  it('refuses an id or a version that is not plain, and the data stays', async () => {
    const { refused, scanned } = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        yield* files.install(release('1.4.0'));
        yield* files.dataFolder('todos');
        const tries = [
          files.install({ ...release('1.4.0'), version: 'data' }),
          files.install({ ...release('1.4.0'), version: '..' }),
          files.removeVersion({ id: 'todos', version: 'data' }),
          files.removeVersion({ id: 'todos', version: '..' }),
          files.removeData('../todos'),
          files.dataFolder('..'),
        ];
        const refused = yield* Effect.forEach(tries, (attempt) =>
          Effect.map(Effect.flip(attempt), ({ _tag }) => _tag),
        );
        return { refused, scanned: yield* files.scan };
      }),
    );
    expect(new Set(refused)).toEqual(new Set(['AppFilesFailed']));
    expect(scanned.withData).toEqual(['todos']);
    expect(sorted(scanned.versions)).toEqual(['todos/1.4.0']);
  });

  it('finds only plain ids and versions on disk', async () => {
    const scanned = await withFiles(
      Effect.gen(function* () {
        const folder = yield* Folder;
        yield* folder.directory('apps/todos/1.4.0');
        yield* folder.directory('apps/todos/notes.txt');
        yield* folder.directory('apps/Odd Name/1.0.0');
        return yield* (yield* AppFiles).scan;
      }),
    );
    expect(sorted(scanned.versions)).toEqual(['todos/1.4.0']);
  });
});
