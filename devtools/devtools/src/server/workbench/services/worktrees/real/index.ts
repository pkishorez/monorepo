import { execFile } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { Effect, Layer } from 'effect';
import { NotAProject } from '../../../rpc/workbench/contract/index.js';
import type { Worktree } from '../../../rpc/workbench/contract/index.js';
import { Worktrees } from '../contract/index.js';
import { treeOf } from './tree.js';

interface StatMark {
  readonly path: string;
  readonly mtimeMs: number | null;
  readonly size: number | null;
}

interface Listed {
  readonly path: string;
  readonly worktrees: ReadonlyArray<Worktree>;
}

interface CachedList {
  readonly value: Listed;
  readonly marks: ReadonlyArray<StatMark>;
}

const markOf = (path: string): StatMark => {
  const info = statSync(path, { throwIfNoEntry: false });
  return {
    path,
    mtimeMs: info?.mtimeMs ?? null,
    size: info?.size ?? null,
  };
};

const isSameMark = ({ path, mtimeMs, size }: StatMark) => {
  const now = statSync(path, { throwIfNoEntry: false });
  return (now?.mtimeMs ?? null) === mtimeMs && (now?.size ?? null) === size;
};

const headIn = (worktree: string): string | null => {
  const dotGit = join(worktree, '.git');
  const info = statSync(dotGit, { throwIfNoEntry: false });
  if (info === undefined) return null;
  if (info.isDirectory()) return join(dotGit, 'HEAD');
  try {
    const line = readFileSync(dotGit, 'utf8').trim();
    if (!line.startsWith('gitdir:')) return null;
    return join(resolve(worktree, line.slice('gitdir:'.length).trim()), 'HEAD');
  } catch {
    return null;
  }
};

const marksFor = ({ path, worktrees }: Listed): ReadonlyArray<StatMark> => {
  const paths = new Set<string>([
    join(path, '.git', 'HEAD'),
    join(path, '.git', 'worktrees'),
  ]);
  for (const one of worktrees) {
    paths.add(one.path);
    paths.add(join(one.path, 'workbench.ts'));
    const head = headIn(one.path);
    if (head !== null) paths.add(head);
  }
  return [...paths].map(markOf);
};

const gitWorktrees = (folder: string) =>
  Effect.callback<string, NotAProject>((resume, signal) => {
    execFile(
      'git',
      ['-C', folder, 'worktree', 'list', '--porcelain'],
      { signal },
      (error, out, err) =>
        resume(
          error === null
            ? Effect.succeed(out)
            : Effect.fail(
                new NotAProject({
                  path: folder,
                  message: err.includes('not a git repository')
                    ? `${folder} is not a git repository.`
                    : err.trim() || error.message,
                }),
              ),
        ),
    );
  });

const listed = (porcelain: string) =>
  porcelain
    .trim()
    .split('\n\n')
    .flatMap((block) => {
      const lines = block.split('\n');
      const after = (word: string) =>
        lines.find((line) => line.startsWith(word))?.slice(word.length);
      const path = after('worktree ');
      return path === undefined || lines.includes('bare')
        ? []
        : [{ path, branch: after('branch refs/heads/') }];
    });

const slug = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');

const withIds = (found: ReturnType<typeof listed>): ReadonlyArray<Worktree> => {
  const taken = new Set<string>();
  return found.map(({ path, branch }) => {
    const name = branch ?? basename(path);
    const base = slug(name) || 'worktree';
    let id = base;
    for (let next = 2; taken.has(id); next++) id = `${base}-${next}`;
    taken.add(id);
    return {
      id,
      name,
      path,
      hasWorkbench: existsSync(join(path, 'workbench.ts')),
    };
  });
};

export const worktreesLayer = Layer.sync(Worktrees)(() => {
  const listCache = new Map<string, CachedList>();
  return {
    tree: treeOf,
    list: (folder) =>
      Effect.gen(function* () {
        const key = resolve(folder);
        const cached = listCache.get(key);
        if (cached !== undefined && cached.marks.every(isSameMark))
          return cached.value;
        const out = yield* gitWorktrees(key);
        const all = listed(out);
        const [main] = all;
        if (main === undefined)
          return yield* new NotAProject({
            path: folder,
            message: `git lists no worktree in ${folder}.`,
          });
        const value: Listed = {
          path: main.path,
          worktrees: withIds(all.filter(({ path }) => existsSync(path))),
        };
        listCache.set(key, { value, marks: marksFor(value) });
        return value;
      }),
  };
});
