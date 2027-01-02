import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { CliPlatform } from '@kestack/cli-platform/node';
import {
  LARGEST_FILE,
  PART_BYTES,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { FakeWorld } from '@kestack/kabuki/fake';
import { DISK_IS_FULL } from '../../disk/contract/index.ts';
import { disk } from '../../disk/fake/index.ts';
import { nodeDiskLayer } from '../../disk/real/index.ts';
import { UploadFiles } from '../contract/index.ts';
import type { ChatFile } from '../contract/index.ts';
import { uploadFiles } from '../fake/index.ts';
import { diskUploadFilesLayer } from '../real/index.ts';

const bytesOf = (text: string) => new TextEncoder().encode(text);

const LETTER: ChatFile = {
  fileId: 'letter',
  name: 'Letter to me.txt',
  mediaType: 'text/plain',
  bytes: 10,
};

const HOUR = 3_600_000;

const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const world = () => FakeWorld.make([disk, uploadFiles]);

const realLayer = (folder: string) =>
  diskUploadFilesLayer('uploads').pipe(
    Layer.provide(nodeDiskLayer),
    Layer.provide(
      CliPlatform.layer({ app: 'connect', environment: 'local', folder }),
    ),
  );

const freshFolder = () => realpathSync(mkdtempSync(join(tmpdir(), 'uploads-')));

const using =
  <E0>(layer: () => Layer.Layer<UploadFiles, E0>) =>
  <A, E>(use: (files: UploadFiles['Service']) => Effect.Effect<A, E>) =>
    Effect.runPromise(
      Effect.flatMap(UploadFiles, use).pipe(Effect.provide(layer())),
    );

const arrive = (
  files: UploadFiles['Service'],
  file: ChatFile = LETTER,
  text = '0123456789',
) =>
  Effect.andThen(
    files.open(file),
    files.add({ fileId: file.fileId, at: 0, data: bytesOf(text) }),
  );

const keepsTheContract = (run: ReturnType<typeof using>) => {
  it('takes a file in parts, and goes on where it was', () =>
    run((files) =>
      Effect.gen(function* () {
        const part = (at: number, text: string) =>
          files.add({ fileId: 'letter', at, data: bytesOf(text) });
        expect(yield* files.open(LETTER)).toBe(0);
        expect(yield* part(0, '0123')).toBe(4);
        expect(yield* files.open(LETTER)).toBe(4);
        expect(yield* part(0, '0123')).toBe(4);
        expect(yield* part(2, '2345')).toBe(6);
        expect(yield* Effect.flip(part(8, '89'))).toMatchObject({
          _tag: 'PartNotNext',
          arrived: 6,
        });
        expect((yield* Effect.flip(part(6, '67890')))._tag).toBe('NotTaken');
        expect(yield* part(6, '6789')).toBe(10);
      }),
    ));

  it('takes several parts sent at once, in order', () =>
    run((files) =>
      Effect.gen(function* () {
        yield* files.open(LETTER);
        const arrived = yield* Effect.forEach(
          ['01', '23', '45', '67', '89'],
          (text, place) =>
            files.add({
              fileId: 'letter',
              at: place * 2,
              data: bytesOf(text),
            }),
          { concurrency: 'unbounded' },
        );
        expect(arrived).toEqual([2, 4, 6, 8, 10]);
      }),
    ));

  it('refuses what is no file, what is too large, and what was never opened', () =>
    run((files) =>
      Effect.gen(function* () {
        for (const wrong of [
          { ...LETTER, fileId: '../../etc' },
          { ...LETTER, fileId: '' },
          { ...LETTER, fileId: '.' },
          { ...LETTER, fileId: 'a/b' },
          { ...LETTER, fileId: 'Letter' },
          { ...LETTER, bytes: -1 },
          { ...LETTER, bytes: 1.5 },
          { ...LETTER, bytes: LARGEST_FILE + 1 },
        ])
          expect((yield* Effect.flip(files.open(wrong)))._tag).toBe('NotTaken');
        yield* Effect.flip(
          files.add({ fileId: 'letter', at: 0, data: bytesOf('a') }),
        );
        yield* files.open({ ...LETTER, bytes: LARGEST_FILE });
        yield* Effect.flip(files.open({ ...LETTER, name: 'Other.txt' }));
        yield* Effect.flip(
          files.add({
            fileId: 'letter',
            at: 0,
            data: new Uint8Array(PART_BYTES + 1),
          }),
        );
        yield* files.remove('letter');
        yield* files.remove('letter');
        expect(yield* files.open(LETTER)).toBe(0);
      }),
    ));

  it('moves what arrived to its chat, also when asked twice, and nothing when one is missing', () =>
    run((files) =>
      Effect.gen(function* () {
        const other = { ...LETTER, fileId: 'other', name: 'Other.txt' };
        yield* arrive(files);
        yield* files.open(other);
        const why = yield* Effect.flip(
          files.moveToChat('todos', [LETTER, other]),
        );
        expect(why.message).toContain('“Other.txt” has not fully arrived');
        expect(yield* files.inChat('todos', 'letter')).toBeNull();
        yield* files.moveToChat('todos', [LETTER]);
        yield* files.moveToChat('todos', [LETTER]);
        expect(yield* files.inChat('todos', 'letter')).toMatchObject(LETTER);
        expect(yield* files.inChat('other', 'letter')).toBeNull();
        yield* files.forgetChat('todos');
        expect(yield* files.inChat('todos', 'letter')).toBeNull();
      }),
    ));

  it('says a file is all there once a chat has it, and keeps no second copy', () =>
    run((files) =>
      Effect.gen(function* () {
        yield* arrive(files);
        yield* files.moveToChat('todos', [LETTER]);
        expect(yield* files.open(LETTER)).toBe(LETTER.bytes);
        yield* Effect.flip(
          files.add({ fileId: 'letter', at: 0, data: bytesOf('0') }),
        );
        expect(yield* files.open({ ...LETTER, name: 'Other.txt' })).toBe(0);
      }),
    ));

  it('takes an empty file', () =>
    run((files) =>
      Effect.gen(function* () {
        const empty = { ...LETTER, bytes: 0 };
        yield* files.open(empty);
        yield* files.moveToChat('todos', [empty]);
        expect(yield* files.inChat('todos', 'letter')).toMatchObject(empty);
      }),
    ));

  it('hands the agent where the files are, and the pictures it can see', () =>
    run((files) =>
      Effect.gen(function* () {
        const data = atob(PIXEL);
        const picture = {
          fileId: 'garden',
          name: 'garden.png',
          mediaType: 'image/png',
          bytes: data.length,
        };
        const notOne = { ...LETTER, name: 'fake.png', mediaType: 'image/png' };
        yield* files.open(picture);
        yield* files.add({
          fileId: 'garden',
          at: 0,
          data: Uint8Array.from(data, (one) => one.charCodeAt(0)),
        });
        yield* arrive(files, notOne);
        yield* files.moveToChat('todos', [picture, notOne]);
        const handed = yield* files.forAgent('todos', {
          text: 'Look',
          files: [picture, notOne],
        });
        expect(handed.images).toEqual([
          { mediaType: 'image/png', data: btoa(data) },
        ]);
        expect(handed.prompt).toMatch(
          /^Look\n\n.*:\n- \/.*\/garden\/garden\.png\n- \/.*\/letter\/fake\.png$/,
        );
      }),
    ));
};

describe('fake', () => keepsTheContract(using(() => world().layer)));

describe('real', () => {
  keepsTheContract(using(() => realLayer(freshFolder())));

  it('goes on after Connect restarted, from what is on the disk', async () => {
    const folder = freshFolder();
    const run = using(() => realLayer(folder));
    await run((files) =>
      Effect.andThen(
        files.open(LETTER),
        files.add({ fileId: 'letter', at: 0, data: bytesOf('01234') }),
      ),
    );
    await run((files) =>
      Effect.gen(function* () {
        expect(yield* files.open(LETTER)).toBe(5);
        yield* files.add({ fileId: 'letter', at: 5, data: bytesOf('56789') });
        yield* files.moveToChat('todos', [LETTER]);
        const path = (yield* files.inChat('todos', 'letter'))?.path ?? '';
        expect(readFileSync(path, 'utf8')).toBe('0123456789');
        expect(statSync(path).mode & 0o777).toBe(0o600);
      }),
    );
  });

  it('removes the copy that waits when its chat has the file already', async () => {
    const folder = freshFolder();
    const waiting = join(folder, 'uploads/waiting');
    await using(() => realLayer(folder))((files) =>
      Effect.gen(function* () {
        yield* arrive(files);
        const copy = readFileSync(join(waiting, 'letter/.about.json'));
        yield* files.moveToChat('todos', [LETTER]);
        mkdirSync(join(waiting, 'letter'), { recursive: true });
        writeFileSync(join(waiting, 'letter/.about.json'), copy);
        yield* files.moveToChat('todos', [LETTER]);
        expect(readdirSync(waiting)).toEqual([]);
      }),
    );
  });

  it('leaves a file whose description can not be read, and removes one that has none', async () => {
    const folder = freshFolder();
    const waiting = join(folder, 'uploads/waiting');
    await using(() => realLayer(folder))((files) =>
      Effect.gen(function* () {
        for (const fileId of ['broken', 'closed', 'none'])
          yield* arrive(files, { ...LETTER, fileId });
        writeFileSync(join(waiting, 'broken/.about.json'), '{');
        chmodSync(join(waiting, 'closed/.about.json'), 0);
        rmSync(join(waiting, 'none/.about.json'));
        yield* TestClock.setTime(Date.now() + 99 * HOUR);
        yield* files.forgetLeftOvers([]);
        expect(readdirSync(waiting).sort()).toEqual(['broken', 'closed']);
      }).pipe(Effect.provide(TestClock.layer())),
    );
  });

  it('keeps chats apart that differ only in capital letters, on any disk', () =>
    using(() => realLayer(freshFolder()))((files) =>
      Effect.gen(function* () {
        const paths = yield* Effect.forEach(['Todos', 'todos'], (chatId) =>
          Effect.gen(function* () {
            const file = { ...LETTER, fileId: `in-${chatId.charCodeAt(0)}` };
            yield* arrive(files, file);
            yield* files.moveToChat(chatId, [file]);
            const path = (yield* files.inChat(chatId, file.fileId))?.path ?? '';
            return path.toLowerCase().split('/').at(-3);
          }),
        );
        expect(new Set(paths).size).toBe(2);
      }),
    ));

  it('keeps every file inside its own folder, whatever it and its chat are called', async () => {
    const folder = freshFolder();
    await using(() => realLayer(folder))((files) =>
      Effect.forEach(
        ['../../../out.txt', '..', '/etc/passwd', '.about.json'],
        (name, place) =>
          Effect.gen(function* () {
            const file = { ...LETTER, fileId: `file-${place}`, name };
            yield* arrive(files, file);
            yield* files.moveToChat('../..', [file]);
            const found = yield* files.inChat('../..', file.fileId);
            expect(realpathSync(found?.path ?? '')).toMatch(
              new RegExp(
                `/uploads/chats/%2e%2e%2f%2e%2e/file-${place}/[^/.][^/]*$`,
              ),
            );
          }),
      ),
    );
    expect(readdirSync(folder)).toEqual(['uploads']);
  });
});

describe('a full disk', () => {
  it('says so, and the upload goes on once there is room', () => {
    const made = world();
    return Effect.runPromise(
      Effect.gen(function* () {
        const files = yield* UploadFiles;
        const rest = { fileId: 'letter', at: 5, data: bytesOf('56789') };
        yield* files.open(LETTER);
        yield* files.add({ fileId: 'letter', at: 0, data: bytesOf('01234') });
        yield* made.control('disk', 'Fill', {});
        expect(yield* Effect.flip(files.add(rest))).toMatchObject({
          message: DISK_IS_FULL,
        });
        yield* made.control('disk', 'Free', {});
        expect(yield* files.open(LETTER)).toBe(5);
        expect(yield* files.add(rest)).toBe(10);
      }).pipe(Effect.provide(made.layer)),
    );
  });

  it('goes on from half a part, when the connection was lost in it', () => {
    const made = world();
    return Effect.runPromise(
      Effect.gen(function* () {
        const files = yield* UploadFiles;
        yield* files.open(LETTER);
        yield* made.control('uploadFiles', 'DropNext', {});
        yield* Effect.exit(
          files.add({ fileId: 'letter', at: 0, data: bytesOf('0123456789') }),
        );
        expect(yield* files.open(LETTER)).toBe(5);
      }).pipe(Effect.provide(made.layer)),
    );
  });
});

describe('what is left over', () => {
  it('goes 48 hours after its last part, and what a chat has stays', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const files = yield* UploadFiles;
        const named = (fileId: string) => ({ ...LETTER, fileId });
        yield* arrive(files, named('sent'));
        yield* files.moveToChat('todos', [named('sent')]);
        yield* arrive(files, named('orphan'));
        yield* files.moveToChat('gone', [named('orphan')]);
        yield* files.open(named('waits'));
        yield* TestClock.adjust(24 * HOUR);
        yield* files.add({ fileId: 'waits', at: 0, data: bytesOf('01') });
        yield* TestClock.adjust(47 * HOUR);
        yield* files.forgetLeftOvers(['todos']);
        expect(yield* files.open(named('waits'))).toBe(2);
        expect(yield* files.inChat('gone', 'orphan')).not.toBeNull();
        yield* TestClock.adjust(HOUR);
        yield* files.forgetLeftOvers(['todos']);
        expect(yield* files.open(named('waits'))).toBe(0);
        yield* TestClock.adjust(24 * HOUR);
        yield* files.forgetLeftOvers(['todos']);
        expect(yield* files.inChat('gone', 'orphan')).toBeNull();
        expect(yield* files.inChat('todos', 'sent')).not.toBeNull();
      }).pipe(Effect.provide(world().layer), Effect.provide(TestClock.layer())),
    ));
});
