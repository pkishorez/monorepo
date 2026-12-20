import { Effect } from 'effect';

import { Kabuki } from '../../kabuki/index.js';
import { Git, type Range } from '../../services/git/contract/index.js';
import { GitHub } from '../../services/github/contract/index.js';
import { Repositories } from '../../services/repositories/contract/index.js';
import { ChangesRefused, ChangesRpc, type Source } from '../contract/index.js';

const refused = (message: string) => new ChangesRefused({ message });

export const changesRpcLive = ChangesRpc.toLayer(
  Effect.gen(function* () {
    const kabuki = yield* Kabuki;
    const git = yield* Git;
    const gitHub = yield* GitHub;
    const repositories = yield* Repositories;

    const folderOf = (id: string) => {
      const project = kabuki.project(id);
      return project === undefined
        ? Effect.fail(refused(`DevTools keeps no project ${id}.`))
        : Effect.succeed(project.folder);
    };

    const worktreesOf = (folder: string) =>
      repositories
        .worktrees(folder)
        .pipe(Effect.mapError(({ message }) => refused(message)));

    const opened = (folder: string, source: Source) =>
      Effect.gen(function* () {
        if (source._tag === 'Compare') {
          const range: Range = {
            _tag: 'Between',
            base: source.base,
            head: source.head,
          };
          return {
            range,
            title: source.head,
            rangeText: `${source.base}…${source.head}`,
            url: null,
            reviewer: null,
          };
        }
        if (source._tag === 'Uncommitted') {
          const worktree = (yield* worktreesOf(folder)).find(
            (one) => one.folder === source.worktree,
          );
          if (worktree === undefined)
            return yield* refused(
              `${source.worktree} is not a worktree of this project.`,
            );
          const range: Range = { _tag: 'Worktree', folder: worktree.folder };
          return {
            range,
            title: worktree.name,
            rangeText: `${worktree.branch ?? 'HEAD'} · uncommitted`,
            url: null,
            reviewer: null,
          };
        }
        const repository = yield* git.origin(folder);
        if (repository === null)
          return yield* refused('This project has no origin on GitHub.');
        const { account, value } = yield* gitHub.pullRequest(
          repository,
          source.number,
        );
        return {
          range: yield* git.pullRequest(folder, value),
          title: `#${value.number} ${value.title}`,
          rangeText: `${value.base}…${value.head}`,
          url: value.url,
          reviewer: { account, mine: value.mine, myReview: value.myReview },
        };
      });

    return {
      Fetch: ({ project }) => Effect.flatMap(folderOf(project), git.fetch),
      ListUncommitted: ({ project }) =>
        Effect.gen(function* () {
          const worktrees = yield* worktreesOf(yield* folderOf(project));
          const tallied = yield* Effect.forEach(
            worktrees,
            (worktree) =>
              git.tally(worktree.folder).pipe(
                Effect.orElseSucceed(() => ({
                  files: 0,
                  folders: 0,
                  added: 0,
                  removed: 0,
                })),
                Effect.map((tally) => ({
                  name: worktree.name,
                  folder: worktree.folder,
                  path: worktree.path,
                  branch: worktree.branch,
                  main: worktree.main,
                  ...tally,
                })),
              ),
            { concurrency: 4 },
          );
          return {
            worktrees: tallied.sort(
              (one, other) =>
                Number(other.files > 0) - Number(one.files > 0) ||
                Number(other.main) - Number(one.main) ||
                one.name.localeCompare(other.name),
            ),
          };
        }),
      ListBranches: ({ project, remote }) =>
        Effect.flatMap(folderOf(project), (folder) =>
          git.branches(folder, remote),
        ),
      ListCommits: ({ project, branch }) =>
        Effect.flatMap(folderOf(project), (folder) =>
          git.commits(folder, branch),
        ),
      ListChangedFiles: ({ project, source }) =>
        Effect.gen(function* () {
          const folder = yield* folderOf(project);
          const { range, title, rangeText, url, reviewer } = yield* opened(
            folder,
            source,
          );
          const changes = yield* git.changes(folder, range);
          return { title, range: rangeText, url, reviewer, ...changes };
        }),
      ReadDiff: ({ project, source, path }) =>
        Effect.gen(function* () {
          const folder = yield* folderOf(project);
          const { range } = yield* opened(folder, source);
          return yield* git.diff(folder, range, path);
        }),
      ReadFile: ({ project, source, path }) =>
        Effect.gen(function* () {
          const folder = yield* folderOf(project);
          const { range } = yield* opened(folder, source);
          return yield* git.file(folder, range, path);
        }),
    };
  }),
);
