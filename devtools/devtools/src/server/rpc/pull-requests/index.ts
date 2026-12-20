import { Effect } from 'effect';

import { Kabuki } from '../../kabuki/index.js';
import { Git } from '../../services/git/contract/index.js';
import { GitHub } from '../../services/github/contract/index.js';
import { Reviews } from '../../services/reviews/contract/index.js';
import {
  PullRequestsRpc,
  ReviewRefused,
  isWanted,
  progressOf,
  sourceKeyOf,
  type Project,
  type PullRequest,
  type ProjectPullRequests,
  type PullRequestFilter,
} from '../contract/index.js';

export const pullRequestsRpcLive = PullRequestsRpc.toLayer(
  Effect.gen(function* () {
    const { fakeApps } = yield* Kabuki;
    const git = yield* Git;
    const gitHub = yield* GitHub;
    const reviews = yield* Reviews;

    const withProgress = (project: Project, pullRequest: PullRequest) =>
      Effect.gen(function* () {
        const marks = yield* reviews.list(
          project.id,
          sourceKeyOf({ _tag: 'PullRequest', number: pullRequest.number }),
        );
        if (marks.length === 0) return pullRequest;
        const files = yield* git.hashes(project.folder, pullRequest);
        const { total, reviewed, changed } = progressOf(
          files,
          marks.map(({ value }) => value),
        );
        return { ...pullRequest, progress: { total, reviewed, changed } };
      }).pipe(Effect.orElseSucceed(() => pullRequest));

    const read = (project: Project, filter: PullRequestFilter) =>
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
          Effect.flatMap(({ account, value }) =>
            Effect.map(
              Effect.forEach(
                value.filter((pullRequest) => isWanted(filter, pullRequest)),
                (pullRequest) => withProgress(project, pullRequest),
                { concurrency: 4 },
              ),
              (pullRequests): ProjectPullRequests => ({
                ...shown,
                account,
                message: null,
                pullRequests,
              }),
            ),
          ),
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
          (one) => read(one, filter),
          { concurrency: 4 },
        ).pipe(Effect.map((projects) => ({ projects }))),
      SubmitReview: ({ project, number, verdict, body }) =>
        Effect.gen(function* () {
          const found = fakeApps.model.projects.find(
            (one) => one.id === project,
          );
          if (found === undefined)
            return yield* new ReviewRefused({
              message: `DevTools keeps no project ${project}.`,
            });
          const repository = yield* git.origin(found.folder);
          if (repository === null)
            return yield* new ReviewRefused({
              message: 'This project has no origin on GitHub.',
            });
          yield* gitHub
            .review(repository, number, verdict, body)
            .pipe(
              Effect.mapError(({ message }) => new ReviewRefused({ message })),
            );
          return { verdict, at: Date.now() };
        }),
    };
  }),
);
