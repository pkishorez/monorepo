import { Effect, Exit, Fiber, Layer, Ref, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Downloads, Folder } from '@kestack/cli-platform';
import { cliPlatform } from '@kestack/cli-platform/fake';
import { FakeWorld } from '@kestack/kabuki/fake';
import { AppFiles } from '../contract/index.ts';
import { appFilesLayer } from '../real/index.ts';

const release = (version: string) => ({
  id: 'todos',
  version,
  manifest: {
    url: `https://apps.kestack.dev/todos/${version}/app.json`,
    sha256: 'b'.repeat(64),
  },
  server: {
    url: `https://apps.kestack.dev/todos/${version}/server.mjs`,
    sha256: 'a'.repeat(64),
  },
});

const asked = Ref.makeUnsafe<
  ReadonlyArray<{ readonly url: string; readonly at: string }>
>([]);

const recordingLayer = Layer.effect(
  Downloads,
  Effect.map(Downloads, (downloads) => ({
    ...downloads,
    getAt: (wanted, at) =>
      Effect.andThen(
        Ref.update(asked, (all) => [...all, { url: wanted.url, at }]),
        downloads.getAt(wanted, at),
      ),
  })),
);

const withFiles = <A, E>(
  use: Effect.Effect<A, E, AppFiles | Folder | Downloads>,
) => {
  const world = FakeWorld.make(cliPlatform);
  return Effect.runPromise(
    Effect.andThen(Ref.set(asked, []), use).pipe(
      Effect.provide(
        Layer.provideMerge(
          appFilesLayer('users/ada'),
          Layer.provideMerge(recordingLayer, world.layer),
        ),
      ),
    ),
  );
};

const sorted = (versions: ReadonlyArray<{ id: string; version: string }>) =>
  versions.map(({ id, version }) => `${id}/${version}`).sort();

describe('app files', () => {
  it('installs each version of an App in a folder of its own, beside its data', async () => {
    const { first, again, scanned } = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        const first = yield* files.install(release('1.4.0'));
        const again = yield* files.install(release('1.4.0'));
        yield* files.install(release('1.5.0'));
        yield* files.dataFolder('todos');
        return { first, again, scanned: yield* files.scan };
      }),
    );
    expect(first).toMatch(/\/users\/ada\/apps\/todos\/1\.4\.0\/server\.mjs$/);
    expect(again).toBe(first);
    expect(Ref.getUnsafe(asked)).toContainEqual({
      url: 'https://apps.kestack.dev/todos/1.4.0/app.json',
      at: 'users/ada/apps/todos/1.4.0/app.json',
    });
    expect(scanned.withData).toEqual(['todos']);
    expect(sorted(scanned.versions)).toEqual(['todos/1.4.0', 'todos/1.5.0']);
  });

  it('deletes data only once nothing holds it, and holds each App apart', async () => {
    const seen = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        yield* files.dataFolder('todos');
        const held = yield* Scope.make();
        yield* Scope.provide(files.holdData('todos'), held);
        yield* Effect.scoped(files.holdData('notes'));
        const removing = yield* Effect.forkChild(files.removeData('todos'));
        yield* Effect.yieldNow;
        const whileHeld = (yield* files.scan).withData;
        yield* Scope.close(held, Exit.void);
        yield* Fiber.join(removing);
        return { whileHeld, after: (yield* files.scan).withData };
      }),
    );
    expect(seen).toEqual({ whileHeld: ['todos'], after: [] });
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

  it('remembers the Apps it was asked to run', async () => {
    const todos = {
      ...release('1.4.0'),
      state: 'Stopped' as const,
      needs: {},
    };
    const { before, after } = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        const before = yield* files.remembered;
        yield* files.remember([todos]);
        return { before, after: yield* files.remembered };
      }),
    );
    expect(before).toBeNull();
    expect(after).toEqual([todos]);
  });

  it('finds only plain ids and versions on disk', async () => {
    const scanned = await withFiles(
      Effect.gen(function* () {
        const folder = yield* Folder;
        yield* folder.directory('users/ada/apps/todos/1.4.0');
        yield* folder.directory('users/ada/apps/todos/notes.txt');
        yield* folder.directory('users/ada/apps/Odd Name/1.0.0');
        return yield* (yield* AppFiles).scan;
      }),
    );
    expect(sorted(scanned.versions)).toEqual(['todos/1.4.0']);
  });
});
