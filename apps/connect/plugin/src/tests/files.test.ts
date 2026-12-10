import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Stream } from 'effect';
import { afterEach, expect, it } from 'vitest';
import { diskFiles } from '../server/node/files.ts';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

it('writes, lists, reads and removes Files on disk, and refuses a path out of files/', () => {
  const folder = mkdtempSync(join(tmpdir(), 'kit-files-'));
  folders.push(folder);
  const files = diskFiles(folder, 'mac');
  return Effect.runPromise(
    Effect.gen(function* () {
      yield* files.write('a/one.txt', new TextEncoder().encode('one'));
      yield* files.write(
        'two.txt',
        Stream.make(
          new TextEncoder().encode('t'),
          new TextEncoder().encode('wo'),
        ),
      );
      expect(yield* files.list()).toEqual(['a/one.txt', 'two.txt']);
      expect(yield* files.list('a')).toEqual(['a/one.txt']);
      const read = yield* Stream.runCollect(files.read('two.txt'));
      expect(Array.from(read).map(text).join('')).toBe('two');
      yield* files.remove('two.txt');
      expect(yield* files.list()).toEqual(['a/one.txt']);
      expect(files.url('a/one.txt')).toBe('/c/mac/files/a/one.txt');
      expect(yield* files.onDisk!('a/one.txt')).toBe(
        join(folder, 'a', 'one.txt'),
      );
      expect((yield* Effect.flip(files.onDisk!('../x')))._tag).toBe(
        'FileFailed',
      );
      const out = yield* Effect.flip(files.write('../x', new Uint8Array()));
      expect(out._tag).toBe('FileFailed');
    }),
  );
});
