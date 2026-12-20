import type {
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

export const reasonOf = (pullRequest: PullRequest) =>
  pullRequest.requested
    ? 'review requested'
    : pullRequest.assigned
      ? 'assigned'
      : pullRequest.mine
        ? 'yours'
        : null;

export const captionOfPullRequest = (pullRequest: PullRequest, now: number) =>
  [
    `${pullRequest.head} → ${pullRequest.base}`,
    reasonOf(pullRequest),
    pullRequest.draft ? 'draft' : null,
    agoOf(pullRequest.createdAt, now),
  ]
    .filter((part) => part !== null)
    .join(' · ');

export const changedSinceOf = (pullRequest: PullRequest) =>
  pullRequest.changedSince === null || pullRequest.changedSince === 0
    ? null
    : `${pullRequest.changedSince} changed since your review`;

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

export const waitingCountOf = (projects: ReadonlyArray<ProjectPullRequests>) =>
  projects.reduce((sum, { pullRequests }) => sum + pullRequests.length, 0);
