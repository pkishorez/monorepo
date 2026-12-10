import { gunzipSync } from 'node:zlib';

const BLOCK = 512;

const textAt = (bytes: Uint8Array, at: number, length: number) => {
  const slice = bytes.subarray(at, at + length);
  const end = slice.indexOf(0);
  return new TextDecoder().decode(end === -1 ? slice : slice.subarray(0, end));
};

const sizeAt = (bytes: Uint8Array, at: number) =>
  Number.parseInt(textAt(bytes, at + 124, 12).trim() || '0', 8);

const REGULAR = new Set(['0', '\0', '']);

const isSafe = (path: string) =>
  path !== '' &&
  !path.startsWith('/') &&
  !path.includes('\\') &&
  path.split('/').every((part) => part !== '..' && part !== '');

export class TarInvalid extends Error {}

const entriesOf = (tar: Uint8Array) => {
  const files = new Map<string, Uint8Array>();
  for (let at = 0; at + BLOCK <= tar.length;) {
    const name = textAt(tar, at, 100);
    if (name === '') break;
    const prefix = textAt(tar, at + 345, 155);
    const type = textAt(tar, at + 156, 1);
    const size = sizeAt(tar, at);
    const body = at + BLOCK;
    if (Number.isNaN(size) || body + size > tar.length)
      throw new TarInvalid('the archive is cut short');
    const path = (prefix === '' ? name : `${prefix}/${name}`).replace(
      /^\.\//,
      '',
    );
    if (REGULAR.has(type)) {
      if (!isSafe(path))
        throw new TarInvalid(`it holds ${path}, outside its own folder`);
      files.set(path, tar.slice(body, body + size));
    }
    at = body + Math.ceil(size / BLOCK) * BLOCK;
  }
  return files;
};

const withoutTop = (files: ReadonlyMap<string, Uint8Array>) => {
  const tops = new Set([...files.keys()].map((path) => path.split('/')[0]));
  const [top] = tops;
  if (tops.size !== 1 || top === undefined || files.has(top)) return files;
  return new Map(
    [...files].map(([path, bytes]) => [path.slice(top.length + 1), bytes]),
  );
};

export const unpack = (tgz: Uint8Array): ReadonlyMap<string, Uint8Array> =>
  withoutTop(entriesOf(new Uint8Array(gunzipSync(tgz))));
