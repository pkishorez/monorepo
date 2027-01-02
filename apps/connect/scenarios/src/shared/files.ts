import { createHash, randomBytes } from 'node:crypto';
import {
  createReadStream,
  globSync,
  mkdtempSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { Run, Started } from '@kestack/workbench/scenario';

export const newFolder = () => mkdtempSync(join(tmpdir(), 'connect-files-'));

export const writeFile = (folder: string, name: string, megabytes: number) => {
  const at = join(folder, name);
  writeFileSync(at, '');
  for (let written = 0; written < megabytes; written++)
    writeFileSync(at, randomBytes(1024 * 1024), { flag: 'a' });
  return at;
};

const printOf = async (at: string) => {
  const hash = createHash('sha256');
  await pipeline(createReadStream(at), hash);
  return hash.digest('hex');
};

export const isSameFile = async (one: string, other: string) =>
  (await printOf(one)) === (await printOf(other));

export const uploadsOn = async (run: Run, computer: Started) => {
  const data = await run.data(computer);
  const find = (file: string) =>
    globSync(join(data, '**/uploads/waiting/*', basename(file)))[0];
  return {
    find,
    sizeOf: (file: string) => {
      const at = find(file);
      return at === undefined ? 0 : statSync(at).size;
    },
  };
};
