import { Effect, Layer } from 'effect';

import {
  ChangesRefused,
  type PullRequest,
} from '../../../rpc/contract/index.js';
import { GitHub } from '../contract/index.js';

export const gitHub = (
  readable: Readonly<
    Record<
      string,
      {
        readonly account: string;
        readonly pullRequests: ReadonlyArray<PullRequest>;
      }
    >
  >,
) => {
  const refused = (repository: string) =>
    new ChangesRefused({
      message: `No GitHub account signed in to gh can read ${repository}. Sign in with: gh auth login`,
    });
  return Layer.succeed(GitHub)({
    pullRequests: (repository) => {
      const found = readable[repository];
      return found === undefined
        ? Effect.fail(refused(repository))
        : Effect.succeed({ account: found.account, value: found.pullRequests });
    },
    pullRequest: (repository, number) => {
      const found = readable[repository];
      const pullRequest = found?.pullRequests.find(
        (one) => one.number === number,
      );
      return found === undefined || pullRequest === undefined
        ? Effect.fail(refused(repository))
        : Effect.succeed({ account: found.account, value: pullRequest });
    },
    review: (repository, number) =>
      readable[repository]?.pullRequests.some((one) => one.number === number)
        ? Effect.void
        : Effect.fail(refused(repository)),
  });
};
