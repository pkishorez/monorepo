import { basename } from 'node:path';

import { Effect, Layer } from 'effect';

import { FolderRefused } from '../../../../rpc/contract/index.js';
import { Repositories } from '../contract/index.js';

export const repositories = (
  repos: ReadonlyArray<string>,
): FakeRepositories => {
  const gone: Array<string> = [];
  const refused = (message: string) =>
    Effect.fail(new FolderRefused({ message }));
  const repositoryOf = (folder: string) =>
    repos.find((top) => folder === top || folder.startsWith(`${top}/`)) ?? null;
  return {
    gone,
    layer: Layer.succeed(Repositories)({
      where: (folder) => {
        const repository = repositoryOf(folder);
        return Effect.succeed({
          found: !gone.includes(folder),
          repository,
          repo: repository === null ? null : basename(repository),
          worktree: null,
          branch: repository === null ? null : 'main',
          path:
            repository === null ? folder : folder.slice(repository.length + 1),
        });
      },
      folders: () => refused('The fake has no folders.'),
      repository: (folder) =>
        gone.includes(folder)
          ? refused(`${folder} is not there.`)
          : repos.includes(folder)
            ? Effect.succeed({
                folder,
                path: folder,
                name: basename(folder),
                worktrees: 1,
              })
            : refused(`${folder} is not the top folder of a git repository.`),
      worktrees: () => Effect.succeed([]),
      packages: () => Effect.succeed([]),
    }),
  };
};

export interface FakeRepositories {
  readonly gone: Array<string>;
  readonly layer: Layer.Layer<Repositories>;
}
