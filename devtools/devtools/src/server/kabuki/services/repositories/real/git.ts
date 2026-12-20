import { readFile, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';

import type { Where, Worktree } from '../../../../rpc/contract/index.js';

export const shortened = (folder: string) => {
  const home = homedir();
  return folder === home || folder.startsWith(`${home}/`)
    ? `~${folder.slice(home.length)}`
    : folder;
};

export const text = (file: string) =>
  readFile(file, 'utf8').then(
    (read) => read.trim(),
    () => null,
  );

const isFolder = (path: string) =>
  stat(path).then(
    (found) => found.isDirectory(),
    () => false,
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
  if (await isFolder(git)) return { dir: git, common: null };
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

export const isTop = (folder: string) => isFolder(join(folder, '.git'));

export const located = async (folder: string): Promise<Where> => {
  const there = await stat(folder).catch(() => null);
  const outside = {
    repository: null,
    repo: null,
    worktree: null,
    branch: null,
    path: shortened(folder),
  };
  if (there === null) return { found: false, ...outside };
  const git = await gitAbove(folder);
  if (git === null) return { found: true, ...outside };
  const { dir, common } = await gitDirOf(git.top, git.git);
  const repository = common === null ? git.top : dirname(common);
  return {
    found: true,
    repository,
    repo: basename(repository),
    worktree: common === null ? null : basename(git.top),
    branch: branchOf(await text(join(dir, 'HEAD'))),
    path: relative(git.top, folder),
  };
};

const linked = async (top: string, name: string) => {
  const dir = join(top, '.git', 'worktrees', name);
  const pointer = await text(join(dir, 'gitdir'));
  if (pointer === null) return [];
  const folder = dirname(isAbsolute(pointer) ? pointer : join(dir, pointer));
  if (!(await isFolder(folder))) return [];
  return [
    {
      name: basename(folder),
      folder,
      path: shortened(folder),
      branch: branchOf(await text(join(dir, 'HEAD'))),
      main: false,
    },
  ];
};

export const worktreesOf = async (
  top: string,
): Promise<ReadonlyArray<Worktree>> => {
  const names = await readdir(join(top, '.git', 'worktrees')).catch(() => []);
  const others = (await Promise.all(names.map((name) => linked(top, name))))
    .flat()
    .sort((one, other) => one.name.localeCompare(other.name));
  return [
    {
      name: basename(top),
      folder: top,
      path: shortened(top),
      branch: branchOf(await text(join(top, '.git', 'HEAD'))),
      main: true,
    },
    ...others,
  ];
};
