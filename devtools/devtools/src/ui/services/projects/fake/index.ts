import { Effect, Layer } from 'effect';
import { ProjectRefused } from '../../../../server/contracts/projects/index.js';
import { Projects, type Project, type Worktree } from '../contract/index.js';

const name = (path: string) => path.split('/').at(-1) ?? path;

export const fakeProjects = (repos: ReadonlyArray<FakeRepo>) => {
  const recent: Array<Project> = [];
  const repoOf = (path: string) =>
    Effect.fromNullishOr(
      repos.find((repo) => repo.worktrees.some((one) => one.path === path)),
    ).pipe(
      Effect.mapError(
        () =>
          new ProjectRefused({
            message: `${path} is not in a git repository.`,
          }),
      ),
    );
  const layer = Layer.succeed(Projects)({
    recent: Effect.sync(() => [...recent]),
    open: (path) =>
      Effect.map(repoOf(path), (repo) => {
        const project = { path: repo.path, name: name(repo.path) };
        recent.splice(
          0,
          recent.length,
          project,
          ...recent.filter((one) => one.path !== repo.path),
        );
        return project;
      }),
    worktrees: (path) =>
      Effect.map(repoOf(path), (repo) => [...repo.worktrees]),
    branches: (path) => Effect.map(repoOf(path), (repo) => [...repo.branches]),
    addWorktree: (path, branch) =>
      Effect.map(repoOf(path), (repo) => {
        const made: Worktree = {
          path: `${repo.path}/.claude/worktrees/${branch}`,
          branch,
          main: false,
          removable: true,
        };
        repo.worktrees.push(made);
        repo.branches.splice(repo.branches.indexOf(branch), 1);
        return made;
      }),
    removeWorktree: (path, worktree) =>
      Effect.flatMap(repoOf(path), (repo) => {
        const at = repo.worktrees.findIndex((one) => one.path === worktree);
        if (at === -1 || !repo.worktrees[at]!.removable)
          return Effect.fail(
            new ProjectRefused({
              message: 'DevTools removes only the worktrees it made.',
            }),
          );
        repo.worktrees.splice(at, 1);
        return Effect.void;
      }),
  });
  return { layer, recent };
};

export interface FakeRepo {
  readonly path: string;
  readonly worktrees: Array<Worktree>;
  readonly branches: Array<string>;
}
