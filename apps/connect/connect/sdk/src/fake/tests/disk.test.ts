import { Effect, FileSystem } from 'effect';
import { expect, it } from 'vitest';
import { fakeDisk } from '../disk.ts';

it('keeps what is written, moved and deleted, as a disk does', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const disk = yield* FileSystem.FileSystem;
      yield* disk.makeDirectory('/data/new');
      expect(yield* disk.readDirectory('/data')).toEqual(['one.txt', 'new']);
      const temporary = yield* Effect.scoped(
        Effect.gen(function* () {
          const folder = yield* disk.makeTempDirectoryScoped({
            directory: '/data/new',
          });
          yield* disk.writeFileString(`${folder}/part`, 'two');
          yield* disk.rename(`${folder}/part`, '/data/new/two.txt');
          return folder;
        }),
      );
      expect(yield* disk.exists(temporary)).toBe(false);
      expect(yield* disk.readFileString('/data/new/two.txt')).toBe('two');
      expect(Number((yield* disk.stat('/data/new/two.txt')).size)).toBe(3);
      yield* disk.remove('/data/new', { recursive: true });
      expect(yield* disk.readDirectory('/data')).toEqual(['one.txt']);
      expect(
        (yield* Effect.flip(disk.readFile('/data/new/two.txt'))).reason._tag,
      ).toBe('NotFound');
    }).pipe(Effect.provide(fakeDisk({ '/data/one.txt': 'one' }))),
  ));
