import { gunzipSync, gzipSync } from 'node:zlib';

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

const TOP = 'package';

const MODE = 0o644;

const octal = (value: number, length: number) =>
  `${value.toString(8).padStart(length - 1, '0')}\0`;

const splitPath = (path: string) => {
  if (new TextEncoder().encode(path).length <= 100)
    return { name: path, prefix: '' };
  const cut = path.lastIndexOf('/', 155);
  const name = path.slice(cut + 1);
  if (cut <= 0 || new TextEncoder().encode(name).length > 100)
    throw new TarInvalid(`${path} is too long for a Package`);
  return { name, prefix: path.slice(0, cut) };
};

const headerOf = (path: string, size: number) => {
  const header = new Uint8Array(BLOCK);
  const put = (at: number, value: string) =>
    header.set(new TextEncoder().encode(value), at);
  const { name, prefix } = splitPath(path);
  put(0, name);
  put(100, octal(MODE, 8));
  put(108, octal(0, 8));
  put(116, octal(0, 8));
  put(124, octal(size, 12));
  put(136, octal(0, 12));
  put(148, '        ');
  put(156, '0');
  put(257, 'ustar\0');
  put(263, '00');
  put(345, prefix);
  const sum = header.reduce((total, byte) => total + byte, 0);
  put(148, `${sum.toString(8).padStart(6, '0')}\0 `);
  return header;
};

export const pack = (files: ReadonlyMap<string, Uint8Array>): Uint8Array => {
  const blocks: Array<Uint8Array> = [];
  for (const path of [...files.keys()].sort()) {
    if (!isSafe(path))
      throw new TarInvalid(`${path} is outside the Package's folder`);
    const body = files.get(path)!;
    blocks.push(headerOf(`${TOP}/${path}`, body.length));
    const padded = new Uint8Array(Math.ceil(body.length / BLOCK) * BLOCK);
    padded.set(body);
    blocks.push(padded);
  }
  blocks.push(new Uint8Array(BLOCK * 2));
  const tar = new Uint8Array(
    blocks.reduce((size, block) => size + block.length, 0),
  );
  let at = 0;
  for (const block of blocks) {
    tar.set(block, at);
    at += block.length;
  }
  return new Uint8Array(gzipSync(tar, { level: 9 }));
};
