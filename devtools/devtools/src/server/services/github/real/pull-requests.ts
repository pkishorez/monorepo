import { Effect, Schema } from 'effect';

import {
  ChangesRefused,
  type Asked,
  type Checks,
  type Decision,
  type MyReview,
  type PullRequest,
  type Verdict,
} from '../../../rpc/contract/index.js';
import type { Account } from './accounts.js';
import { gh } from './gh.js';

export const FIELDS =
  'number,title,author,headRefName,baseRefName,headRefOid,createdAt,updatedAt,isDraft,changedFiles,additions,deletions,url,assignees,reviewRequests,reviewDecision,statusCheckRollup,latestReviews';

const Login = Schema.Struct({ login: Schema.optionalKey(Schema.String) });

const Check = Schema.Struct({
  status: Schema.optionalKey(Schema.String),
  conclusion: Schema.optionalKey(Schema.String),
  state: Schema.optionalKey(Schema.String),
});

const FAILED = new Set([
  'FAILURE',
  'TIMED_OUT',
  'CANCELLED',
  'ACTION_REQUIRED',
  'STARTUP_FAILURE',
  'ERROR',
]);

const WAITING = new Set(['PENDING', 'EXPECTED']);

export const checksOf = (
  rollup: ReadonlyArray<typeof Check.Type>,
): Checks | null => {
  if (rollup.length === 0) return null;
  if (
    rollup.some(
      ({ conclusion, state }) =>
        FAILED.has(conclusion ?? '') || FAILED.has(state ?? ''),
    )
  )
    return 'failing';
  if (
    rollup.some(
      ({ status, state }) =>
        (status !== undefined && status !== 'COMPLETED') ||
        WAITING.has(state ?? ''),
    )
  )
    return 'pending';
  return 'passing';
};

const decisionOf = (decision: string): Decision | null =>
  decision === 'APPROVED'
    ? 'approved'
    : decision === 'CHANGES_REQUESTED'
      ? 'changes-requested'
      : null;

const VERDICTS: Readonly<Record<string, Verdict>> = {
  APPROVED: 'approved',
  CHANGES_REQUESTED: 'changes-requested',
  COMMENTED: 'commented',
};

const Review = Schema.Struct({
  author: Schema.NullOr(Login),
  state: Schema.String,
  submittedAt: Schema.optionalKey(Schema.NullOr(Schema.String)),
});

const myReviewOf = (
  reviews: ReadonlyArray<typeof Review.Type>,
  login: string,
): MyReview | null =>
  reviews
    .flatMap(({ author, state, submittedAt }) => {
      const verdict = VERDICTS[state];
      return author?.login === login &&
        verdict !== undefined &&
        submittedAt != null
        ? [{ verdict, at: Date.parse(submittedAt) }]
        : [];
    })
    .reduce<MyReview | null>(
      (last, review) => (last === null || review.at > last.at ? review : last),
      null,
    );

const Listed = Schema.Struct({
  number: Schema.Number,
  title: Schema.String,
  author: Schema.NullOr(Login),
  headRefName: Schema.String,
  baseRefName: Schema.String,
  headRefOid: Schema.String,
  createdAt: Schema.String,
  updatedAt: Schema.String,
  isDraft: Schema.Boolean,
  changedFiles: Schema.Number,
  additions: Schema.Number,
  deletions: Schema.Number,
  url: Schema.String,
  assignees: Schema.Array(Login),
  reviewRequests: Schema.Array(Login),
  reviewDecision: Schema.optionalKey(Schema.String),
  statusCheckRollup: Schema.optionalKey(Schema.Array(Check)),
  latestReviews: Schema.optionalKey(Schema.Array(Review)),
});

const decode = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Array(Listed)),
);

const pullRequestOf = (
  listed: typeof Listed.Type,
  login: string,
): PullRequest => ({
  number: listed.number,
  title: listed.title,
  author: listed.author?.login ?? '',
  avatar:
    listed.author?.login === undefined
      ? null
      : `https://github.com/${listed.author.login}.png?size=72`,
  head: listed.headRefName,
  base: listed.baseRefName,
  headOid: listed.headRefOid,
  createdAt: Date.parse(listed.createdAt),
  updatedAt: Date.parse(listed.updatedAt),
  draft: listed.isDraft,
  files: listed.changedFiles,
  added: listed.additions,
  removed: listed.deletions,
  url: listed.url,
  requested: listed.reviewRequests.some((one) => one.login === login),
  assigned: listed.assignees.some((one) => one.login === login),
  mine: listed.author?.login === login,
  asked: null,
  decision: decisionOf(listed.reviewDecision ?? ''),
  checks: checksOf(listed.statusCheckRollup ?? []),
  progress: null,
  myReview: myReviewOf(listed.latestReviews ?? [], login),
});

export const pullRequestsIn = (json: string, login: string) =>
  decode(json).pipe(
    Effect.map((listed) =>
      listed
        .map((one) => pullRequestOf(one, login))
        .sort((one, other) => other.updatedAt - one.updatedAt),
    ),
    Effect.mapError(
      () =>
        new ChangesRefused({
          message: 'gh answered with something unexpected.',
        }),
    ),
  );

const Event = Schema.Struct({
  __typename: Schema.String,
  createdAt: Schema.String,
  actor: Schema.NullOr(Login),
  requestedReviewer: Schema.optionalKey(Schema.NullOr(Login)),
  assignee: Schema.optionalKey(Schema.NullOr(Login)),
});

const Timelines = Schema.fromJsonString(
  Schema.Struct({
    data: Schema.Struct({
      repository: Schema.Record(
        Schema.String,
        Schema.NullOr(
          Schema.Struct({
            timelineItems: Schema.Struct({ nodes: Schema.Array(Event) }),
          }),
        ),
      ),
    }),
  }),
);

const EVENT = { requested: 'ReviewRequestedEvent', assigned: 'AssignedEvent' };

const EVENTS = `timelineItems(itemTypes: [REVIEW_REQUESTED_EVENT, ASSIGNED_EVENT], last: 50) {
  nodes {
    __typename
    ... on ReviewRequestedEvent { createdAt actor { login } requestedReviewer { ... on User { login } } }
    ... on AssignedEvent { createdAt actor { login } assignee { ... on User { login } } }
  }
}`;

export const timelineQueryOf = (numbers: ReadonlyArray<number>) =>
  `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${numbers
    .map(
      (number) => `pr${number}: pullRequest(number: ${number}) { ${EVENTS} }`,
    )
    .join(' ')} } }`;

export const askedIn = (
  json: string,
  pullRequests: ReadonlyArray<PullRequest>,
  login: string,
): ReadonlyMap<number, Asked> => {
  const found = new Map<number, Asked>();
  const read = Schema.decodeUnknownOption(Timelines)(json);
  if (read._tag === 'None') return found;
  for (const pullRequest of pullRequests) {
    const kind = pullRequest.requested ? 'requested' : 'assigned';
    const nodes =
      read.value.data.repository[`pr${pullRequest.number}`]?.timelineItems
        .nodes ?? [];
    const last = nodes
      .filter(
        (event) =>
          event.__typename === EVENT[kind] &&
          (event.requestedReviewer ?? event.assignee)?.login === login,
      )
      .at(-1);
    if (last !== undefined)
      found.set(pullRequest.number, {
        by: last.actor?.login ?? null,
        at: Date.parse(last.createdAt),
      });
  }
  return found;
};

const askedOf = (
  repository: string,
  pullRequests: ReadonlyArray<PullRequest>,
  account: Account,
) => {
  const asking = pullRequests.filter(
    ({ requested, assigned }) => requested || assigned,
  );
  const [owner, name] = repository.split('/');
  return asking.length === 0 || owner === undefined || name === undefined
    ? Effect.succeed(new Map<number, Asked>())
    : gh(
        [
          'api',
          'graphql',
          '-f',
          `query=${timelineQueryOf(asking.map(({ number }) => number))}`,
          '-f',
          `owner=${owner}`,
          '-f',
          `name=${name}`,
        ],
        account.token,
      ).pipe(
        Effect.map((json) => askedIn(json, asking, account.name)),
        Effect.orElseSucceed(() => new Map<number, Asked>()),
      );
};

export const withAsked = (
  repository: string,
  pullRequests: ReadonlyArray<PullRequest>,
  account: Account,
) =>
  Effect.map(askedOf(repository, pullRequests, account), (asked) =>
    pullRequests.map((pullRequest) => ({
      ...pullRequest,
      asked: asked.get(pullRequest.number) ?? null,
    })),
  );

export const listed = (repository: string, account: Account) =>
  gh(
    [
      'pr',
      'list',
      '--repo',
      repository,
      '--state',
      'open',
      '--limit',
      '200',
      '--json',
      FIELDS,
    ],
    account.token,
  ).pipe(
    Effect.flatMap((json) => pullRequestsIn(json, account.name)),
    Effect.flatMap((found) => withAsked(repository, found, account)),
  );

export const viewed = (repository: string, number: number, account: Account) =>
  gh(
    ['pr', 'view', String(number), '--repo', repository, '--json', FIELDS],
    account.token,
  ).pipe(
    Effect.flatMap((json) => pullRequestsIn(`[${json}]`, account.name)),
    Effect.map((found) => found[0]!),
  );
