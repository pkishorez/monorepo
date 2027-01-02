import { expect, it } from 'vitest';
import { pictureTypeOf, safeName } from '../shared/index.ts';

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

const jpeg = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc0, 0, 17, 8];

it.each([
  ['a PNG', png(2000, 10), 'image/png'],
  ['a PNG that is too wide', png(2001, 10), null],
  ['a PNG with no size', png(0, 10), null],
  ['a GIF', bytes('GIF89a', [10, 0, 10, 0]), 'image/gif'],
  ['a JPEG', bytes(jpeg, [0, 20, 0, 30]), 'image/jpeg'],
  ['a large JPEG', bytes(jpeg, [0, 20, 15, 160]), null],
  ['a JPEG cut short', bytes([0xff, 0xd8, 0xff, 0xe0, 255, 255]), null],
  [
    'a WebP',
    bytes(
      'RIFF',
      [0, 0, 0, 0],
      'WEBPVP8X',
      [10, 0, 0, 0, 0, 0, 0, 0],
      [9, 0, 0, 9, 0, 0],
    ),
    'image/webp',
  ],
  ['a page called a picture', bytes('<html><script>alert(1)</script>'), null],
  ['nothing', new Uint8Array(), null],
])('knows what an agent can see of %s', (_, data, type) => {
  expect(pictureTypeOf(data)).toBe(type);
});
