import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Option, Schema } from 'effect';

const Built = Schema.fromJsonString(
  Schema.Struct({
    tree: Schema.String,
    apps: Schema.Record(Schema.String, Schema.String),
  }),
);

const decode = Schema.decodeUnknownOption(Built);
const encode = Schema.encodeSync(Built);

const fileIn = (worktree: string) => join(worktree, '.workbench', 'built.json');

export const hashOf = (from: string) =>
  createHash('sha256').update(from).digest('hex');

type Apps = Readonly<Record<string, string>>;

export const builtAt = (worktree: string, tree: string): Apps => {
  try {
    return Option.match(decode(readFileSync(fileIn(worktree), 'utf8')), {
      onNone: () => ({}),
      onSome: (built) => (built.tree === tree ? built.apps : {}),
    });
  } catch {
    return {};
  }
};

export const keepBuilt = (worktree: string, tree: string, apps: Apps) => {
  mkdirSync(dirname(fileIn(worktree)), { recursive: true });
  writeFileSync(fileIn(worktree), encode({ tree, apps }));
};

export const forgetBuilt = (worktree: string) =>
  rmSync(fileIn(worktree), { force: true });
