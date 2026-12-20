import { readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';

import { Effect } from 'effect';

import type { Where } from '../../../../rpc/contract/index.js';

const shortened = (folder: string) => {
  const home = homedir();
  return folder === home || folder.startsWith(`${home}/`)
    ? `~${folder.slice(home.length)}`
    : folder;
};

const text = (file: string) =>
  readFile(file, 'utf8').then(
    (read) => read.trim(),
    () => null,
  );

const gitAbove = async (
  folder: string,
): Promise<{ readonly top: string; readonly git: string } | null> => {
  const git = join(folder, '.git');
  const found = await stat(git).catch(() => null);
  if (found !== null) return { top: folder, git };
  const above = dirname(folder);
  return above === folder ? null : gitAbove(above);
};

const gitDirOf = async (top: string, git: string) => {
  if ((await stat(git)).isDirectory()) return { dir: git, common: null };
  const pointer = (await text(git))?.replace(/^gitdir:\s*/, '') ?? '';
  const dir = isAbsolute(pointer) ? pointer : join(top, pointer);
  const common = await text(join(dir, 'commondir'));
  return { dir, common: common === null ? null : join(dir, common) };
};

const branchOf = (head: string | null) => {
  if (head === null) return null;
  const ref = /^ref: refs\/heads\/(.+)$/.exec(head);
  return ref === null ? head.slice(0, 7) : ref[1]!;
};

const located = async (folder: string): Promise<Where> => {
  const there = await stat(folder).catch(() => null);
  const outside = {
    repo: null,
    worktree: null,
    branch: null,
    path: shortened(folder),
  };
  if (there === null) return { found: false, ...outside };
  const git = await gitAbove(folder);
  if (git === null) return { found: true, ...outside };
  const { dir, common } = await gitDirOf(git.top, git.git);
  return {
    found: true,
    repo: basename(common === null ? git.top : dirname(common)),
    worktree: common === null ? null : basename(git.top),
    branch: branchOf(await text(join(dir, 'HEAD'))),
    path: relative(git.top, folder),
  };
};

export const where = (folder: string) => Effect.promise(() => located(folder));
