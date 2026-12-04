import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { Disk } from '../contract/index.ts';
import { DiskReal } from '../real/index.ts';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const run = <A, E>(effect: Effect.Effect<A, E, Disk>) =>
  Effect.runPromise(Effect.provide(effect, DiskReal));

describe('the disk', () => {
  it('looks at a path, lists the folders in one, links followed, and makes one', () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'code-disk-')));
    folders.push(root);
    mkdirSync(join(root, 'app'));
    writeFileSync(join(root, 'file.txt'), '');
    symlinkSync(join(root, 'app'), join(root, 'link'));
    symlinkSync(join(root, 'nowhere'), join(root, 'broken'));
    return run(
      Effect.gen(function* () {
        const disk = yield* Effect.service(Disk);
        expect(yield* disk.look(join(root, 'link'))).toEqual({
          _tag: 'Folder',
          path: join(root, 'app'),
        });
        expect((yield* disk.look(join(root, 'file.txt')))._tag).toBe('Missing');
        const inside = yield* disk.folders(root);
        expect(
          [...inside].sort((a, b) => a.name.localeCompare(b.name)),
        ).toEqual([
          { name: 'app', path: join(root, 'app') },
          { name: 'link', path: join(root, 'app') },
        ]);
        yield* disk.make(join(root, 'new'));
        expect((yield* Effect.flip(disk.make(join(root, 'new')))).kind).toBe(
          'exists',
        );
        expect((yield* Effect.flip(disk.make(join(root, 'a', 'b')))).kind).toBe(
          'missing',
        );
        expect(
          (yield* Effect.flip(disk.folders(join(root, 'gone')))).kind,
        ).toBe('missing');
      }),
    );
  });

  it('saves a file in folders it makes, and removes a folder whole', () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'code-disk-')));
    folders.push(root);
    const file = join(root, 'one', 'two', 'file.txt');
    return run(
      Effect.gen(function* () {
        const disk = yield* Effect.service(Disk);
        yield* disk.save(file, new Uint8Array([104, 105]));
        expect(readFileSync(file, 'utf8')).toBe('hi');
        yield* disk.remove(join(root, 'one'));
        expect(existsSync(join(root, 'one'))).toBe(false);
        yield* disk.remove(join(root, 'one'));
      }),
    );
  });
});
