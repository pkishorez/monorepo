import { Context } from 'effect';
import type { Effect } from 'effect';

import type {
  ChangesRefused,
  PullRequest,
  Verdict,
} from '../../../rpc/contract/index.js';

export class GitHub extends Context.Service<GitHub, GitHubShape>()(
  'Devtools/server/GitHub',
) {}

export interface Read<A> {
  readonly account: string;
  readonly value: A;
}

export interface GitHubShape {
  readonly pullRequests: (
    repository: string,
  ) => Effect.Effect<Read<ReadonlyArray<PullRequest>>, ChangesRefused>;
  readonly pullRequest: (
    repository: string,
    number: number,
  ) => Effect.Effect<Read<PullRequest>, ChangesRefused>;
  readonly review: (
    repository: string,
    number: number,
    verdict: Verdict,
    body: string,
  ) => Effect.Effect<void, ChangesRefused>;
}
