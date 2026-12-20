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

export const AskedSchema = Schema.Struct({
  by: Schema.NullOr(Schema.String),
  at: Schema.Number,
}).annotate({
  title: 'Asked',
  description:
    'Who asked for my review, or assigned it to me, and when; who is null when GitHub does not say.',
});
export type Asked = typeof AskedSchema.Type;

export const ReviewProgressSchema = Schema.Struct({
  total: Schema.Number,
  reviewed: Schema.Number,
  changed: Schema.Number,
}).annotate({
  title: 'Review progress',
  description:
    'How far I am through reviewing a pull request: its files, the ones I reviewed as they are now, and the ones that changed since I reviewed them.',
});
export type ReviewProgress = typeof ReviewProgressSchema.Type;

export const DecisionSchema = Schema.Literals([
  'approved',
  'changes-requested',
]);
export type Decision = typeof DecisionSchema.Type;

export const VerdictSchema = Schema.Literals([
  'approved',
  'changes-requested',
  'commented',
]).annotate({
  title: 'Verdict',
  description:
    'What a review of a whole pull request says: approve it, ask for changes before it merges, or comment without a verdict.',
});
export type Verdict = typeof VerdictSchema.Type;

export const MyReviewSchema = Schema.Struct({
  verdict: VerdictSchema,
  at: Schema.Number,
}).annotate({
  title: 'My review',
  description: 'The last review I sent on a pull request, and when.',
});
export type MyReview = typeof MyReviewSchema.Type;

export class ReviewRefused extends Schema.TaggedError<ReviewRefused>(
  'ReviewRefused',
)('ReviewRefused', { message: Schema.String }) {}

export const ChecksSchema = Schema.Literals(['passing', 'failing', 'pending']);
export type Checks = typeof ChecksSchema.Type;

export const PullRequestSchema = Schema.Struct({
  number: Schema.Number,
  title: Schema.String,
  author: Schema.String,
  avatar: Schema.NullOr(Schema.String),
  head: Schema.String,
  base: Schema.String,
  headOid: Schema.String,
  createdAt: Schema.Number,
  updatedAt: Schema.Number,
  draft: Schema.Boolean,
  files: Schema.Number,
  added: Schema.Number,
  removed: Schema.Number,
  url: Schema.String,
  requested: Schema.Boolean,
  assigned: Schema.Boolean,
  mine: Schema.Boolean,
  asked: Schema.NullOr(AskedSchema),
  decision: Schema.NullOr(DecisionSchema),
  checks: Schema.NullOr(ChecksSchema),
  progress: Schema.NullOr(ReviewProgressSchema),
  myReview: Schema.NullOr(MyReviewSchema),
}).annotate({
  title: 'Pull request',
  description:
    "An open pull request: who opened it, why it is on my list and who put it there, its size, GitHub's review decision and checks, my last review of it, and, once I have started reviewing it, how far I am.",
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
    'The open pull requests of one project, last updated first, with the GitHub account that read them, or why they could not be read.',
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
  Rpc.make('SubmitReview', {
    payload: {
      project: Schema.String,
      number: Schema.Number,
      verdict: VerdictSchema,
      body: Schema.String,
    },
    success: MyReviewSchema,
    error: ReviewRefused,
  }),
);

export const isWanted = (filter: PullRequestFilter, pullRequest: PullRequest) =>
  filter === 'all' ||
  (filter === 'mine' && pullRequest.mine) ||
  (filter === 'assigned' && pullRequest.assigned) ||
  (filter === 'waiting' && (pullRequest.requested || pullRequest.assigned));
