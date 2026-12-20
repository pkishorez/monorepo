import { Effect } from 'effect';

import { Kabuki } from '../../kabuki/index.js';
import { Git } from '../../services/git/contract/index.js';
import { GitHub } from '../../services/github/contract/index.js';
import {
  PullRequestsRpc,
  isWanted,
  type Project,
  type ProjectPullRequests,
} from '../contract/index.js';

export const pullRequestsRpcLive = PullRequestsRpc.toLayer(
  Effect.gen(function* () {
    const { fakeApps } = yield* Kabuki;
    const git = yield* Git;
    const gitHub = yield* GitHub;

    const read = (project: Project) =>
      Effect.gen(function* () {
        const shown = {
          project: project.id,
          name: project.name,
          account: null,
          pullRequests: [],
        };
        const repository = yield* git.origin(project.folder);
        if (repository === null)
          return {
            ...shown,
            message: 'This project has no origin on GitHub.',
          } satisfies ProjectPullRequests;
        return yield* gitHub.pullRequests(repository).pipe(
          Effect.map(({ account, value }): ProjectPullRequests => ({
            ...shown,
            account,
            message: null,
            pullRequests: value,
          })),
          Effect.catch(({ message }) =>
            Effect.succeed<ProjectPullRequests>({ ...shown, message }),
          ),
        );
      });

    return {
      ListPullRequests: ({ filter, project }) =>
        Effect.forEach(
          fakeApps.model.projects.filter(
            (one) => one.found && (project === undefined || one.id === project),
          ),
          read,
          { concurrency: 4 },
        ).pipe(
          Effect.map((projects) => ({
            projects: projects.map((one) => ({
              ...one,
              pullRequests: one.pullRequests.filter((pullRequest) =>
                isWanted(filter, pullRequest),
              ),
            })),
          })),
        ),
    };
  }),
);
