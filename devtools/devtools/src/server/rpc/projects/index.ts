import { Effect } from 'effect';

import { Kabuki } from '../../kabuki/index.js';
import { Repositories } from '../../kabuki/services/repositories/contract/index.js';
import { ProjectsRpc } from '../contract/index.js';

export const projectsRpcLive = ProjectsRpc.toLayer(
  Effect.gen(function* () {
    const { fakeApps } = yield* Kabuki;
    const repositories = yield* Repositories;
    return {
      ListFolders: ({ path }) => repositories.folders(path),
      AddProject: ({ folder }) =>
        fakeApps.operations
          .addProject({ folder })
          .pipe(Effect.catchTag('Stopped', Effect.die)),
      RemoveProject: ({ id }) =>
        fakeApps.operations
          .removeProject({ id })
          .pipe(Effect.catchTag('Stopped', Effect.die)),
      ListWorktrees: ({ folder }) =>
        Effect.map(repositories.worktrees(folder), (worktrees) => ({
          worktrees,
        })),
      ListPackages: ({ folder }) =>
        Effect.map(repositories.packages(folder), (packages) => ({
          packages,
        })),
    };
  }),
);
