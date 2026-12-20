import type {
  MyReview,
  ProjectPullRequests,
  PullRequest,
  PullRequestFilter,
} from '../../../server/rpc/contract/index.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const FILTERS: ReadonlyArray<{
  readonly value: PullRequestFilter;
  readonly label: string;
}> = [
  { value: 'waiting', label: 'Waiting on me' },
  { value: 'assigned', label: 'Assigned to me' },
  { value: 'mine', label: 'Mine' },
  { value: 'all', label: 'All open' },
];

export const EMPTY: Record<
  PullRequestFilter,
  { readonly title: string; readonly said: string }
> = {
  waiting: {
    title: 'Nothing waits on you',
    said: 'No one has asked for your review. All open shows every pull request.',
  },
  assigned: {
    title: 'Nothing assigned to you',
    said: 'No open pull request is assigned to you. All open shows every one.',
  },
  mine: {
    title: 'None of yours open',
    said: 'You have no open pull request. All open shows everyone’s.',
  },
  all: {
    title: 'No open pull requests',
    said: 'A pull request opened on GitHub shows here.',
  },
};

export const agoOf = (at: number, now: number) => {
  const gone = Math.max(0, now - at);
  if (gone < MINUTE) return 'just now';
  if (gone < HOUR) return `${Math.floor(gone / MINUTE)} min ago`;
  if (gone < DAY) return `${Math.floor(gone / HOUR)}h ago`;
  if (gone < 2 * DAY) return 'yesterday';
  if (gone < 14 * DAY) return `${Math.floor(gone / DAY)} days ago`;
  return `${Math.floor(gone / (7 * DAY))} weeks ago`;
};

export const linesOf = (count: number) =>
  count >= 1000
    ? `${(count / 1000).toFixed(count >= 10_000 ? 0 : 1)}k`
    : `${count}`;

const plural = (count: number, one: string) =>
  `${count} ${count === 1 ? one : `${one}s`}`;

const askedOf = (pullRequest: PullRequest, now: number) => {
  if (!pullRequest.requested && !pullRequest.assigned) return null;
  const what = pullRequest.requested ? 'Review requested' : 'Assigned';
  const { asked } = pullRequest;
  if (asked === null) return what;
  return `${what}${asked.by === null ? '' : ` by ${asked.by}`} ${agoOf(asked.at, now)}`;
};

export const fullTimeOf = (at: number) =>
  new Date(at).toLocaleString('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export type ProgressRow =
  | { readonly _tag: 'NotStarted' }
  | {
      readonly _tag: 'Reviewing';
      readonly reviewed: number;
      readonly total: number;
      readonly said: string;
      readonly changed: { readonly said: string; readonly full: string } | null;
    }
  | { readonly _tag: 'Reviewed' };

const progressRowOf = ({ progress }: PullRequest): ProgressRow => {
  if (progress === null) return { _tag: 'NotStarted' };
  const { total, reviewed, changed } = progress;
  if (total > 0 && reviewed === total) return { _tag: 'Reviewed' };
  return {
    _tag: 'Reviewing',
    reviewed,
    total,
    said: `${reviewed} / ${total} reviewed`,
    changed:
      changed === 0
        ? null
        : {
            said: `${changed} changed`,
            full: `${plural(changed, 'file')} changed since you reviewed ${changed === 1 ? 'it' : 'them'}`,
          },
  };
};

const CHECKS = {
  passing: 'Checks pass',
  failing: 'Checks fail',
  pending: 'Checks running',
} as const;

const DECISIONS = {
  approved: 'Approved',
  'changes-requested': 'Changes requested',
} as const;

const VERDICTS = {
  approved: 'You approved',
  'changes-requested': 'You requested changes',
  commented: 'You commented',
} as const;

export const myReviewOf = (myReview: MyReview | null, now: number) =>
  myReview === null
    ? null
    : {
        tag: myReview.verdict,
        said: VERDICTS[myReview.verdict],
        ago: agoOf(myReview.at, now),
        full: fullTimeOf(myReview.at),
      };

export type MyReviewRow = NonNullable<ReturnType<typeof myReviewOf>>;

export const pullRequestRowOf = (pullRequest: PullRequest, now: number) => ({
  number: `#${pullRequest.number}`,
  title: pullRequest.title,
  draft: pullRequest.draft,
  author: pullRequest.author === '' ? 'someone' : pullRequest.author,
  avatar: pullRequest.avatar,
  asked: askedOf(pullRequest, now),
  branches: `${pullRequest.head} → ${pullRequest.base}`,
  updated: {
    said: `updated ${agoOf(pullRequest.updatedAt, now)}`,
    full: fullTimeOf(pullRequest.updatedAt),
    at: new Date(pullRequest.updatedAt).toISOString(),
  },
  opened: {
    said: `opened ${agoOf(pullRequest.createdAt, now)}`,
    full: fullTimeOf(pullRequest.createdAt),
    at: new Date(pullRequest.createdAt).toISOString(),
  },
  added: `+${linesOf(pullRequest.added)}`,
  removed: `−${linesOf(pullRequest.removed)}`,
  files: plural(pullRequest.files, 'file'),
  progress: progressRowOf(pullRequest),
  myReview: myReviewOf(pullRequest.myReview, now),
  decision:
    pullRequest.decision === null
      ? null
      : { tag: pullRequest.decision, said: DECISIONS[pullRequest.decision] },
  checks:
    pullRequest.checks === null
      ? null
      : { tag: pullRequest.checks, said: CHECKS[pullRequest.checks] },
});

export type PullRequestRow = ReturnType<typeof pullRequestRowOf>;

const matches = (pullRequest: PullRequest, text: string) => {
  const words = text.trim().toLowerCase();
  return (
    words === '' ||
    `#${pullRequest.number} ${pullRequest.title} ${pullRequest.head} ${pullRequest.author}`
      .toLowerCase()
      .includes(words)
  );
};

export const filteredOf = (
  projects: ReadonlyArray<ProjectPullRequests>,
  text: string,
) =>
  projects.map((project) => ({
    ...project,
    pullRequests: project.pullRequests.filter((one) => matches(one, text)),
  }));
