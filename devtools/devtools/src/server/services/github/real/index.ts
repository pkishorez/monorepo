import { Effect, Layer } from 'effect';

import { GitHub } from '../contract/index.js';
import { accountFor, type Account } from './accounts.js';
import { gh } from './gh.js';
import { listed, viewed } from './pull-requests.js';
import { reviewed } from './review.js';

export const gitHubLayer = Layer.sync(GitHub)(() => {
  const accountCache = new Map<string, Account>();
  const reader = (repository: string) => {
    const cached = accountCache.get(repository);
    return cached !== undefined
      ? Effect.succeed(cached)
      : Effect.tap(accountFor(repository), (account) =>
          Effect.sync(() => accountCache.set(repository, account)),
        );
  };
  return {
    pullRequests: (repository) =>
      Effect.flatMap(reader(repository), (account) =>
        Effect.map(listed(repository, account), (value) => ({
          account: account.name,
          value,
        })),
      ),
    pullRequest: (repository, number) =>
      Effect.flatMap(reader(repository), (account) =>
        Effect.map(viewed(repository, number, account), (value) => ({
          account: account.name,
          value,
        })),
      ),
    review: (repository, number, verdict, body) =>
      Effect.flatMap(reader(repository), (account) =>
        reviewed(gh, repository, number, verdict, body, account.token),
      ),
  };
});
