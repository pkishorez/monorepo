import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { Effect, Layer, Schema } from 'effect';
import { NotAProject } from '../../../rpc/workbench/contract/index.js';
import type { Worktree } from '../../../rpc/workbench/contract/index.js';
import { Projects } from '../contract/index.js';

const Stored = Schema.fromJsonString(
  Schema.Struct({ projects: Schema.Array(Schema.String) }),
);

const git = (folder: string, args: ReadonlyArray<string>) =>
  Effect.callback<string, NotAProject>((resume, signal) => {
    execFile('git', ['-C', folder, ...args], { signal }, (error, out, err) =>
      resume(
        error === null
          ? Effect.succeed(out)
          : Effect.fail(
              new NotAProject({
                path: folder,
                message: err.trim() || error.message,
              }),
            ),
      ),
    );
  });

const worktreesListed = (porcelain: string) =>
  porcelain
    .trim()
    .split('\n\n')
    .flatMap((block) => {
      const lines = block.split('\n');
      const path = lines
        .find((line) => line.startsWith('worktree '))
        ?.slice('worktree '.length);
      if (
        path === undefined ||
        lines.includes('bare') ||
        lines.some((line) => line.startsWith('prunable'))
      )
        return [];
      const branch = lines
        .find((line) => line.startsWith('branch '))
        ?.slice('branch '.length)
        .replace(/^refs\/heads\//, '');
      return [{ path, branch: branch ?? null }];
    });

const listWorkbenches = (worktree: string) =>
  Effect.map(
    git(worktree, [
      'ls-files',
      '--cached',
      '--others',
      '--exclude-standard',
      '-z',
      '--',
      'workbench.ts',
      '*/workbench.ts',
    ]),
    (out) =>
      [...new Set(out.split('\0').filter((file) => file !== ''))]
        .map((file) => join(worktree, file))
        .toSorted(),
  );

const worktreesIn = (folder: string) =>
  Effect.map(git(folder, ['worktree', 'list', '--porcelain']), worktreesListed);

export const projectsLayer = ({
  dataFolder,
}: {
  readonly dataFolder: string;
}) => {
  const file = join(dataFolder, 'projects.json');
  const stored = (): ReadonlyArray<string> => {
    try {
      return Schema.decodeUnknownSync(Stored)(readFileSync(file, 'utf8'))
        .projects;
    } catch (cause) {
      if (cause instanceof Error && 'code' in cause && cause.code === 'ENOENT')
        return [];
      throw cause;
    }
  };
  const store = (projects: ReadonlyArray<string>) => {
    mkdirSync(dataFolder, { recursive: true });
    writeFileSync(`${file}.next`, JSON.stringify({ projects }, null, 2));
    renameSync(`${file}.next`, file);
  };
  const projectAt = (path: string) => ({ path, name: basename(path) });

  return Layer.succeed(Projects)({
    list: Effect.sync(() => stored().map(projectAt)),
    add: (folder) =>
      Effect.gen(function* () {
        const [main] = yield* worktreesIn(resolve(folder));
        if (main === undefined)
          return yield* new NotAProject({
            path: folder,
            message: 'git lists no worktree here',
          });
        yield* Effect.sync(() => {
          const now = stored();
          if (!now.includes(main.path)) store([...now, main.path]);
        });
        return projectAt(main.path);
      }),
    listWorktrees: (project) =>
      Effect.flatMap(worktreesIn(project), (worktrees) =>
        Effect.forEach(
          worktrees,
          ({ path, branch }) =>
            Effect.map(listWorkbenches(path), (workbenches): Worktree => ({
              path,
              branch,
              workbenches,
            })),
          { concurrency: 8 },
        ),
      ),
  });
};
