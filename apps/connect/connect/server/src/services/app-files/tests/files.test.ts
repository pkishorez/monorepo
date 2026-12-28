import { Effect, Exit, Fiber, Layer, Ref, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Downloads, Folder } from '@kestack/cli-platform';
import { cliPlatform } from '@kestack/cli-platform/fake';
import { FakeWorld } from '@kestack/kabuki/fake';
import { AppFiles } from '../contract/index.ts';
import { appFilesLayer } from '../real/index.ts';

const OLD = 'a'.repeat(64);
const NEW = 'b'.repeat(64);

const fileUrl = (sha256: string) => `https://connect.test/files/${sha256}.mjs`;

const todos = (sha256: string) => ({
  id: 'todos',
  server: { url: fileUrl(sha256), sha256 },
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

const sorted = (servers: ReadonlyArray<{ id: string; sha256: string }>) =>
  servers.map(({ id, sha256 }) => `${id}/${sha256}`).sort();

describe('app files', () => {
  it('installs each file of an App in a folder of its own, beside its data', async () => {
    const { first, again, scanned } = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        const first = yield* files.install(todos(OLD));
        const again = yield* files.install(todos(OLD));
        yield* files.install(todos(NEW));
        yield* files.dataFolder('todos');
        return { first, again, scanned: yield* files.scan };
      }),
    );
    expect(first.endsWith(`/users/ada/apps/todos/${OLD}/server.mjs`)).toBe(
      true,
    );
    expect(again).toBe(first);
    expect(Ref.getUnsafe(asked)).toContainEqual({
      url: fileUrl(OLD),
      at: `users/ada/apps/todos/${OLD}/server.mjs`,
    });
    expect(scanned.withData).toEqual(['todos']);
    expect(sorted(scanned.servers)).toEqual([`todos/${OLD}`, `todos/${NEW}`]);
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

  it('deletes one file, and keeps the data and every other file', async () => {
    const scanned = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        yield* files.install(todos(OLD));
        yield* files.install(todos(NEW));
        yield* files.dataFolder('todos');
        yield* files.removeServer({ id: 'todos', sha256: OLD });
        return yield* files.scan;
      }),
    );
    expect(scanned.withData).toEqual(['todos']);
    expect(sorted(scanned.servers)).toEqual([`todos/${NEW}`]);
  });

  it("deletes an App's data, and keeps its files and every other App's data", async () => {
    const scanned = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        yield* files.install(todos(OLD));
        yield* files.dataFolder('todos');
        yield* files.dataFolder('notes');
        yield* files.removeData('todos');
        return yield* files.scan;
      }),
    );
    expect(scanned.withData).toEqual(['notes']);
    expect(sorted(scanned.servers)).toEqual([`todos/${OLD}`]);
  });

  it('refuses an id or a hash that is not plain, and the data stays', async () => {
    const { refused, scanned } = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        yield* files.install(todos(OLD));
        yield* files.dataFolder('todos');
        const tries = [
          files.install({
            id: 'todos',
            server: { url: fileUrl(OLD), sha256: 'data' },
          }),
          files.install({
            id: 'todos',
            server: { url: fileUrl(OLD), sha256: '..' },
          }),
          files.removeServer({ id: 'todos', sha256: 'data' }),
          files.removeServer({ id: 'todos', sha256: '..' }),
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
    expect(sorted(scanned.servers)).toEqual([`todos/${OLD}`]);
  });

  it('remembers the Apps it was asked to run', async () => {
    const { id, server } = todos(OLD);
    const stopped = {
      id,
      state: 'Stopped' as const,
      from: { _tag: 'Release' as const, server },
    };
    const { before, after } = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        const before = yield* files.remembered;
        yield* files.remember([stopped]);
        return { before, after: yield* files.remembered };
      }),
    );
    expect(before).toBeNull();
    expect(after).toEqual([stopped]);
  });

  it('keeps how a Local App was built until its data is deleted', async () => {
    const builds = {
      current: { serverSha256: OLD, uiSha256: NEW, builtAt: 5 },
      buildsWith: 'pnpm run build',
      problem: null,
      history: [],
    };
    const { before, kept, file, after } = await withFiles(
      Effect.gen(function* () {
        const files = yield* AppFiles;
        const before = yield* files.builds('habits');
        yield* files.keepBuilds('habits', builds);
        const kept = yield* files.builds('habits');
        const file = yield* files.install({
          id: 'habits',
          server: { url: null, sha256: OLD },
        });
        yield* files.removeData('habits');
        return { before, kept, file, after: yield* files.builds('habits') };
      }),
    );
    expect(before.current).toBeNull();
    expect(kept).toEqual(builds);
    expect(file.endsWith(`/users/ada/apps/habits/${OLD}/server.mjs`)).toBe(
      true,
    );
    expect(Ref.getUnsafe(asked)).toEqual([]);
    expect(after).toEqual(before);
  });

  it('finds only plain ids and hashes on disk', async () => {
    const scanned = await withFiles(
      Effect.gen(function* () {
        const folder = yield* Folder;
        yield* folder.directory(`users/ada/apps/todos/${OLD}`);
        yield* folder.directory('users/ada/apps/todos/notes.txt');
        yield* folder.directory('users/ada/apps/todos/1.4.0');
        yield* folder.directory(`users/ada/apps/Odd Name/${OLD}`);
        return yield* (yield* AppFiles).scan;
      }),
    );
    expect(sorted(scanned.servers)).toEqual([`todos/${OLD}`]);
  });
});
