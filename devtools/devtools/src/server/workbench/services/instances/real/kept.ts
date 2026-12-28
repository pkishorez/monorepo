import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { Option, Schema } from 'effect';

const Record = Schema.Struct({
  app: Schema.String,
  way: Schema.String,
  startedAt: Schema.Number,
});

const decode = Schema.decodeUnknownOption(Schema.fromJsonString(Record));

export interface Kept {
  readonly name: string;
  readonly folder: string;
  readonly app: string;
  readonly way: string;
  readonly startedAt: number;
}

const root = (worktree: string) => join(worktree, '.workbench');

export const instanceFolder = (worktree: string, name: string) =>
  join(root(worktree), name);

const recordIn = (folder: string) => {
  try {
    return Option.getOrNull(
      decode(readFileSync(join(folder, 'instance.json'), 'utf8')),
    );
  } catch {
    return null;
  }
};

export const keptIn = (worktree: string): ReadonlyArray<Kept> =>
  !existsSync(root(worktree))
    ? []
    : readdirSync(root(worktree)).flatMap((name) => {
        const folder = instanceFolder(worktree, name);
        const record = recordIn(folder);
        return record === null ? [] : [{ name, folder, ...record }];
      });

export const keep = (
  worktree: string,
  name: string,
  record: typeof Record.Type,
): string => {
  const folder = instanceFolder(worktree, name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(root(worktree), '.gitignore'), '*\n');
  const file = join(folder, 'instance.json');
  writeFileSync(`${file}.next`, JSON.stringify(record, null, 2));
  renameSync(`${file}.next`, file);
  return folder;
};

export const claimNumber = (worktree: string, base: string): string => {
  mkdirSync(root(worktree), { recursive: true });
  for (let next = 1; ; next++) {
    const name = `${base}-${next}`;
    try {
      mkdirSync(instanceFolder(worktree, name));
      return name;
    } catch (cause) {
      if (!(
        cause instanceof Error &&
        'code' in cause &&
        cause.code === 'EEXIST'
      ))
        throw cause;
    }
  }
};

export const logIn = (folder: string) => join(folder, 'log');

export const dataIn = (folder: string) => {
  const data = join(folder, 'data');
  mkdirSync(data, { recursive: true });
  return data;
};

export const erase = (folder: string) =>
  rmSync(folder, { recursive: true, force: true });
