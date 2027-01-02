import { Effect, Fiber } from 'effect';
import { expect, it } from 'vitest';
import { oneAtATimeIn, pictureTypeOf, safeName } from '../shared/index.ts';

it.each([
  ['Holiday photo.jpg', 'Holiday photo.jpg'],
  ['../../etc/passwd', '_.._etc_passwd'],
  ['a\\b.txt', 'a_b.txt'],
  ['.ssh', 'ssh'],
  ['...', 'file'],
  ['', 'file'],
  ['\0\n\r\t', 'file'],
  ['one\n- /etc/passwd', 'one- _etc_passwd'],
  ['report\u202egpj.exe', 'reportgpj.exe'],
  ['half \ud83d.txt', 'half \ufffd.txt'],
  ['Cafe\u0301.pdf', 'Caf\u00e9.pdf'],
])('calls %j %j on the disk', (name, safe) => {
  expect(safeName(name)).toBe(safe);
});

it('shortens a long name, and keeps its ending', () => {
  const name = safeName(`${'फ़िल्म '.repeat(60)}.mp4`);
  expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(200);
  expect(name.endsWith('.mp4')).toBe(true);
});

const bytes = (...all: ReadonlyArray<string | ReadonlyArray<number>>) => {
  const data = new Uint8Array(40);
  data.set(
    all.flatMap((one) =>
      typeof one === 'string'
        ? [...one].map((letter) => letter.charCodeAt(0))
        : one,
    ),
  );
  return data;
};

const png = (width: number, height: number) =>
  bytes('\x89PNG\r\n\x1a\n', [0, 0, 0, 13], 'IHDR', [
    0,
    0,
    width >> 8,
    width & 255,
    0,
    0,
    height >> 8,
    height & 255,
  ]);

const ending = (data: Uint8Array, end: string) =>
  Uint8Array.from([...data, ...[...end].map((one) => one.charCodeAt(0))]);

const PNG_END = 'IEND\xae\x42\x60\x82';
const JPEG_END = '\xff\xd9';

const webp = (length: number) =>
  bytes(
    'RIFF',
    [length, 0, 0, 0],
    'WEBPVP8X',
    [10, 0, 0, 0, 0, 0, 0, 0],
    [9, 0, 0, 9, 0, 0],
  );

const jpeg = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc0, 0, 17, 8];

it.each([
  ['a PNG', ending(png(2000, 10), PNG_END), 'image/png'],
  ['a PNG cut off', png(2000, 10), null],
  ['a PNG that is too wide', ending(png(2001, 10), PNG_END), null],
  ['a PNG with no size', ending(png(0, 10), PNG_END), null],
  ['a GIF', ending(bytes('GIF89a', [10, 0, 10, 0]), ';'), 'image/gif'],
  ['a GIF cut off', bytes('GIF89a', [10, 0, 10, 0]), null],
  ['a JPEG', ending(bytes(jpeg, [0, 20, 0, 30]), JPEG_END), 'image/jpeg'],
  ['a JPEG cut off', bytes(jpeg, [0, 20, 0, 30]), null],
  ['a large JPEG', ending(bytes(jpeg, [0, 20, 15, 160]), JPEG_END), null],
  [
    'a JPEG with no size',
    ending(bytes([0xff, 0xd8, 0xff, 0xe0, 255, 255]), JPEG_END),
    null,
  ],
  ['a WebP', webp(32), 'image/webp'],
  ['a WebP cut off', webp(33), null],
  ['a page called a picture', bytes('<html><script>alert(1)</script>'), null],
  ['nothing', new Uint8Array(), null],
])('knows what an agent can see of %s', (_, data, type) => {
  expect(pictureTypeOf(data)).toBe(type);
});

it('does one thing at a time under a name, and keeps no lock nobody holds', async () => {
  const locks = new Map();
  const inTurn = oneAtATimeIn(locks);
  const order: Array<string> = [];
  const work = (name: string) =>
    inTurn('letter')(
      Effect.gen(function* () {
        order.push(`${name} begins`);
        yield* Effect.yieldNow;
        order.push(`${name} ends`);
      }),
    );
  await Effect.runPromise(
    Effect.gen(function* () {
      const all = yield* Effect.forEach(['one', 'two', 'three'], (name) =>
        Effect.forkChild(work(name)),
      );
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(all[2]!);
      yield* Fiber.join(all[0]!);
      yield* Fiber.join(all[1]!);
      yield* Effect.exit(inTurn('other')(Effect.fail('no')));
    }),
  );
  expect(order).toEqual(['one begins', 'one ends', 'two begins', 'two ends']);
  expect(locks.size).toBe(0);
});
