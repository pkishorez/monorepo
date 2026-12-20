import { readdir } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

import type { FolderList } from '../../../../rpc/contract/index.js';
import { isTop, shortened, text, worktreesOf } from './git.js';

const LEFT_OUT = new Set(['node_modules', '.git', 'dist']);

export const nameOf = async (top: string) => {
  const read = await text(join(top, 'package.json'));
  try {
    const { name } = JSON.parse(read ?? '{}') as { readonly name?: unknown };
    return typeof name === 'string' ? name : basename(top);
  } catch {
    return basename(top);
  }
};

export const foldersIn = async (folder: string): Promise<FolderList> => {
  const entries = await readdir(folder, { withFileTypes: true });
  const parent = dirname(folder);
  return {
    path: shortened(folder),
    parent: parent === folder ? null : shortened(parent),
    repository: (await isTop(folder))
      ? {
          name: await nameOf(folder),
          worktrees: (await worktreesOf(folder)).length,
        }
      : null,
    folders: (
      await Promise.all(
        entries
          .filter((entry) => entry.isDirectory() && !LEFT_OUT.has(entry.name))
          .map(async ({ name }) => ({
            name,
            path: shortened(join(folder, name)),
            hidden: name.startsWith('.'),
            repository: await isTop(join(folder, name)),
          })),
      )
    ).sort(
      (one, other) =>
        Number(one.hidden) - Number(other.hidden) ||
        one.name.localeCompare(other.name),
    ),
  };
};
