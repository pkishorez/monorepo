import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const PullRequestFilterSchema = Schema.Literals([
  'waiting',
  'assigned',
  'mine',
  'all',
]).annotate({
  title: 'Pull request filter',
  description:
    'Which open pull requests to list: waiting on me, a review requested from me or assigned to me; assigned to me; mine, the ones I opened; or all.',
});
export type PullRequestFilter = typeof PullRequestFilterSchema.Type;

export const PullRequestSchema = Schema.Struct({
  number: Schema.Number,
  title: Schema.String,
  author: Schema.String,
  head: Schema.String,
  base: Schema.String,
  headOid: Schema.String,
  createdAt: Schema.Number,
  draft: Schema.Boolean,
  added: Schema.Number,
  removed: Schema.Number,
  url: Schema.String,
  requested: Schema.Boolean,
  assigned: Schema.Boolean,
  mine: Schema.Boolean,
  changedSince: Schema.NullOr(Schema.Number),
}).annotate({
  title: 'Pull request',
  description:
    'An open pull request, whether it asks for my review, is assigned to me or is mine, and, once I have started reviewing it, how many files changed since I marked them.',
});
export type PullRequest = typeof PullRequestSchema.Type;

export const ProjectPullRequestsSchema = Schema.Struct({
  project: Schema.String,
  name: Schema.String,
  account: Schema.NullOr(Schema.String),
  message: Schema.NullOr(Schema.String),
  pullRequests: Schema.Array(PullRequestSchema),
}).annotate({
  title: 'Project pull requests',
  description:
    'The open pull requests of one project, newest first, with the GitHub account that read them, or why they could not be read.',
});
export type ProjectPullRequests = typeof ProjectPullRequestsSchema.Type;

export const PullRequestsSchema = Schema.Struct({
  projects: Schema.Array(ProjectPullRequestsSchema),
});
export type PullRequests = typeof PullRequestsSchema.Type;

export const PullRequestsRpc = RpcGroup.make(
  Rpc.make('ListPullRequests', {
    payload: {
      filter: PullRequestFilterSchema,
      project: Schema.optionalKey(Schema.String),
    },
    success: PullRequestsSchema,
  }),
);

export const isWanted = (filter: PullRequestFilter, pullRequest: PullRequest) =>
  filter === 'all' ||
  (filter === 'mine' && pullRequest.mine) ||
  (filter === 'assigned' && pullRequest.assigned) ||
  (filter === 'waiting' && (pullRequest.requested || pullRequest.assigned));
