import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  realpathSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Stream } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Disk } from '../contract/index.ts';
import { disk } from '../fake/index.ts';
import { nodeDiskLayer } from '../real/index.ts';

const text = (said: string) => new TextEncoder().encode(said);

const using = <A, E>(
  layer: Layer.Layer<Disk>,
  use: (disk: Disk['Service']) => Effect.Effect<A, E>,
) => Effect.runPromise(Effect.flatMap(Disk, use).pipe(Effect.provide(layer)));

const keepsTheContract = (layer: Layer.Layer<Disk>, root: string) => {
  it('adds to a file, reads any part of it, moves its folder and removes it', () =>
    using(layer, (disk) =>
      Effect.gen(function* () {
        const readAt = (path: string, at: number, bytes: number) =>
          Effect.map(
            Stream.mkUint8Array(disk.read(path, { at, bytes })),
            (data) => new TextDecoder().decode(data),
          );
        const file = `${root}/one/a b#?.txt`;
        yield* disk.append(file, text('Hello '));
        yield* disk.append(file, text('there'));
        expect((yield* disk.look(file))?.bytes).toBe(11);
        expect(yield* readAt(file, 4, 4)).toBe('o th');
        expect(yield* readAt(file, 6, 99)).toBe('there');
        yield* disk.write(file, text('New'));
        expect(yield* readAt(file, 0, 99)).toBe('New');
        yield* disk.move(`${root}/one`, `${root}/chats/two`);
        expect(yield* disk.look(file)).toBeNull();
        expect(yield* disk.list(`${root}/chats/two`)).toEqual(['a b#?.txt']);
        yield* disk.remove(`${root}/chats`);
        expect(yield* disk.list(`${root}/chats/two`)).toEqual([]);
      }),
    ));

  it('knows what is a file, and where a path ends', () =>
    using(layer, (disk) =>
      Effect.gen(function* () {
        yield* disk.append(`${root}/folder/file`, text('a'));
        expect(yield* disk.look(`${root}/folder`)).toBeNull();
        expect(yield* disk.look(`${root}/gone`)).toBeNull();
        expect(yield* disk.realPath(`${root}/gone`)).toBeNull();
        expect(yield* disk.realPath(`${root}/gone/../folder/./file`)).toBe(
          root === '/made' ? `${root}/folder/file` : null,
        );
        expect(yield* disk.realPath(`${root}/folder/../folder/file`)).toBe(
          `${root}/folder/file`,
        );
      }),
    ));
};

describe('fake', () => keepsTheContract(FakeWorld.make([disk]).layer, '/made'));

describe('real', () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'disk-')));
  keepsTheContract(nodeDiskLayer, root);

  it('keeps what it writes to the User alone', () =>
    using(nodeDiskLayer, (disk) =>
      Effect.gen(function* () {
        yield* disk.append(`${root}/private/file`, text('a'));
        yield* disk.write(`${root}/private/other`, text('a'));
        const mode = (path: string) => statSync(path).mode & 0o777;
        expect(mode(`${root}/private`)).toBe(0o700);
        expect(mode(`${root}/private/file`)).toBe(0o600);
        expect(mode(`${root}/private/other`)).toBe(0o600);
      }),
    ));

  it('follows no link, and never waits for a pipe', () =>
    using(nodeDiskLayer, (disk) =>
      Effect.gen(function* () {
        writeFileSync(`${root}/secret`, 'secret');
        symlinkSync(`${root}/secret`, `${root}/link`);
        execFileSync('mkfifo', [`${root}/pipe`]);
        for (const path of [`${root}/link`, `${root}/pipe`, root]) {
          expect(yield* disk.look(path)).toBeNull();
          const read = disk.read(path, { at: 0, bytes: 9 });
          yield* Effect.flip(Stream.runDrain(read));
        }
        yield* Effect.flip(disk.append(`${root}/link`, text('more')));
      }),
    ));
});
