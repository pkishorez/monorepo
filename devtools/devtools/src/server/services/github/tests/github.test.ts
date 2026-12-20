import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';

import { ChangesRefused, isWanted } from '../../../rpc/contract/index.js';
import { accountsIn, firstReader } from '../real/accounts.js';
import type { Gh } from '../real/gh.js';
import {
  askedIn,
  checksOf,
  pullRequestsIn,
  timelineQueryOf,
} from '../real/pull-requests.js';
import { reviewed } from '../real/review.js';

const STATUS = `github.com
  ✓ Logged in to github.com account kishorenuma (keyring)
  - Active account: true
  - Token: gho_************************************

  ✓ Logged in to github.com account pkishorez (keyring)
  - Active account: false
`;

const listed = (number: number, more: object) => ({
  number,
  title: `PR ${number}`,
  author: { login: 'someone' },
  headRefName: `feat/${number}`,
  baseRefName: 'main',
  headRefOid: 'a'.repeat(40),
  createdAt: `2026-12-0${number}T10:00:00Z`,
  updatedAt: `2026-12-0${number}T12:00:00Z`,
  isDraft: false,
  changedFiles: 4,
  additions: 10,
  deletions: 2,
  url: `https://github.com/o/r/pull/${number}`,
  assignees: [],
  reviewRequests: [],
  ...more,
});

describe('GitHub accounts', () => {
  it('lists every account gh is signed in to', () => {
    expect(accountsIn(STATUS)).toEqual(['kishorenuma', 'pkishorez']);
    expect(accountsIn('You are not logged into any GitHub hosts.')).toEqual([]);
  });

  it('keeps the first account that can read the repository, and asks no more', async () => {
    const asked: Array<string> = [];
    const reads = (name: string) =>
      Effect.sync(() => {
        asked.push(name);
        return name === 'kishorenuma' ? null : { name, token: `t-${name}` };
      });
    expect(
      await Effect.runPromise(
        firstReader(['kishorenuma', 'pkishorez', 'third'], reads),
      ),
    ).toEqual({ name: 'pkishorez', token: 't-pkishorez' });
    expect(asked).toEqual(['kishorenuma', 'pkishorez']);
    expect(await Effect.runPromise(firstReader([], reads))).toBeNull();
  });
});

describe('GitHub pull requests', () => {
  it('says which ask for my review, are assigned to me or are mine, newest first', async () => {
    const found = await Effect.runPromise(
      pullRequestsIn(
        JSON.stringify([
          listed(1, { reviewRequests: [{ login: 'me' }, { name: 'a team' }] }),
          listed(3, { author: { login: 'me' } }),
          listed(2, { assignees: [{ login: 'me' }] }),
        ]),
        'me',
      ),
    );
    expect(
      found.map(({ number, requested, assigned, mine }) => ({
        number,
        requested,
        assigned,
        mine,
      })),
    ).toEqual([
      { number: 3, requested: false, assigned: false, mine: true },
      { number: 2, requested: false, assigned: true, mine: false },
      { number: 1, requested: true, assigned: false, mine: false },
    ]);
    expect(
      found
        .filter((one) => isWanted('waiting', one))
        .map(({ number }) => number),
    ).toEqual([2, 1]);
    expect(
      found
        .filter((one) => isWanted('assigned', one))
        .map(({ number }) => number),
    ).toEqual([2]);
    expect(
      found.filter((one) => isWanted('mine', one)).map(({ number }) => number),
    ).toEqual([3]);
    expect(found.filter((one) => isWanted('all', one))).toHaveLength(3);
  });

  it('refuses an answer it does not understand', async () => {
    const refused = await Effect.runPromise(
      Effect.flip(pullRequestsIn('{"nope":1}', 'me')),
    );
    expect(refused.message).toContain('unexpected');
  });

  it('reads its size, when it was updated, the review decision and the checks, last updated first', async () => {
    const found = await Effect.runPromise(
      pullRequestsIn(
        JSON.stringify([
          listed(1, {
            updatedAt: '2026-12-09T10:00:00Z',
            changedFiles: 47,
            reviewDecision: 'APPROVED',
            statusCheckRollup: [
              {
                __typename: 'CheckRun',
                status: 'COMPLETED',
                conclusion: 'SUCCESS',
              },
            ],
          }),
          listed(2, { reviewDecision: 'CHANGES_REQUESTED' }),
          listed(3, {
            reviewDecision: 'REVIEW_REQUIRED',
            statusCheckRollup: [],
          }),
        ]),
        'me',
      ),
    );
    expect(
      found.map(
        ({ number, files, updatedAt, decision, checks, asked, progress }) => ({
          number,
          files,
          updatedAt,
          decision,
          checks,
          asked,
          progress,
        }),
      ),
    ).toEqual([
      {
        number: 1,
        files: 47,
        updatedAt: Date.parse('2026-12-09T10:00:00Z'),
        decision: 'approved',
        checks: 'passing',
        asked: null,
        progress: null,
      },
      {
        number: 3,
        files: 4,
        updatedAt: Date.parse('2026-12-03T12:00:00Z'),
        decision: null,
        checks: null,
        asked: null,
        progress: null,
      },
      {
        number: 2,
        files: 4,
        updatedAt: Date.parse('2026-12-02T12:00:00Z'),
        decision: 'changes-requested',
        checks: null,
        asked: null,
        progress: null,
      },
    ]);
  });

  it('sums the checks: any failing fails, else any running is pending', () => {
    const run = (status: string, conclusion: string) => ({
      status,
      conclusion,
    });
    expect(checksOf([])).toBeNull();
    expect(
      checksOf([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'SKIPPED')]),
    ).toBe('passing');
    expect(
      checksOf([run('COMPLETED', 'SUCCESS'), run('IN_PROGRESS', '')]),
    ).toBe('pending');
    expect(
      checksOf([run('IN_PROGRESS', ''), run('COMPLETED', 'FAILURE')]),
    ).toBe('failing');
    expect(checksOf([{ state: 'PENDING' }])).toBe('pending');
    expect(checksOf([{ state: 'ERROR' }])).toBe('failing');
  });

  it('says who asked for my review or assigned it to me, and when, from the timeline', async () => {
    const [requested, assigned, unsaid] = await Effect.runPromise(
      pullRequestsIn(
        JSON.stringify([
          listed(3, { reviewRequests: [{ login: 'me' }] }),
          listed(2, { assignees: [{ login: 'me' }] }),
          listed(1, { reviewRequests: [{ login: 'me' }] }),
        ]),
        'me',
      ),
    );
    const timeline = {
      data: {
        repository: {
          pr3: {
            timelineItems: {
              nodes: [
                {
                  __typename: 'ReviewRequestedEvent',
                  createdAt: '2026-12-01T09:00:00Z',
                  actor: { login: 'grace' },
                  requestedReviewer: { login: 'me' },
                },
                {
                  __typename: 'ReviewRequestedEvent',
                  createdAt: '2026-12-02T09:00:00Z',
                  actor: { login: 'grace' },
                  requestedReviewer: { login: 'someone' },
                },
                {
                  __typename: 'ReviewRequestedEvent',
                  createdAt: '2026-12-03T09:00:00Z',
                  actor: { login: 'linus' },
                  requestedReviewer: { login: 'me' },
                },
              ],
            },
          },
          pr2: {
            timelineItems: {
              nodes: [
                {
                  __typename: 'AssignedEvent',
                  createdAt: '2026-12-04T09:00:00Z',
                  actor: null,
                  assignee: { login: 'me' },
                },
              ],
            },
          },
          pr1: { timelineItems: { nodes: [] } },
        },
      },
    };
    const asked = askedIn(
      JSON.stringify(timeline),
      [requested!, assigned!, unsaid!],
      'me',
    );
    expect(asked.get(3)).toEqual({
      by: 'linus',
      at: Date.parse('2026-12-03T09:00:00Z'),
    });
    expect(asked.get(2)).toEqual({
      by: null,
      at: Date.parse('2026-12-04T09:00:00Z'),
    });
    expect(asked.get(1)).toBeUndefined();
    expect(askedIn('not json', [requested!], 'me').size).toBe(0);
    expect(timelineQueryOf([3, 2])).toContain('pr3: pullRequest(number: 3)');
  });
});

describe('GitHub reviews', () => {
  const runner = (fails = false) => {
    const calls: Array<{
      args: ReadonlyArray<string>;
      token: string | undefined;
      input: string | undefined;
    }> = [];
    const run: Gh = (args, token, input) =>
      Effect.suspend(() => {
        calls.push({ args, token, input });
        return fails
          ? Effect.fail(
              new ChangesRefused({ message: 'GraphQL: Could not resolve' }),
            )
          : Effect.succeed('');
      });
    return { calls, run };
  };

  it('sends a verdict as the account that reads the repository, the comment on stdin', async () => {
    const { calls, run } = runner();
    const body = 'Looks good; `rm -rf /` $(whoami) "quoted"';
    await Effect.runPromise(
      reviewed(run, 'o/r', 214, 'approved', body, 't-me'),
    );
    await Effect.runPromise(
      reviewed(run, 'o/r', 214, 'changes-requested', 'Fix it', 't-me'),
    );
    await Effect.runPromise(
      reviewed(run, 'o/r', 7, 'commented', 'A thought', 't-me'),
    );
    expect(calls).toEqual([
      {
        args: [
          'pr',
          'review',
          '214',
          '--repo',
          'o/r',
          '--approve',
          '--body-file',
          '-',
        ],
        token: 't-me',
        input: body,
      },
      {
        args: [
          'pr',
          'review',
          '214',
          '--repo',
          'o/r',
          '--request-changes',
          '--body-file',
          '-',
        ],
        token: 't-me',
        input: 'Fix it',
      },
      {
        args: [
          'pr',
          'review',
          '7',
          '--repo',
          'o/r',
          '--comment',
          '--body-file',
          '-',
        ],
        token: 't-me',
        input: 'A thought',
      },
    ]);
  });

  it('approves with no comment, and sends no body at all', async () => {
    const { calls, run } = runner();
    await Effect.runPromise(reviewed(run, 'o/r', 214, 'approved', '', 't'));
    expect(calls).toEqual([
      {
        args: ['pr', 'review', '214', '--repo', 'o/r', '--approve'],
        token: 't',
        input: undefined,
      },
    ]);
  });

  it('passes on why GitHub refused it', async () => {
    const { run } = runner(true);
    const refused = await Effect.runPromise(
      Effect.flip(reviewed(run, 'o/r', 214, 'approved', '', 't')),
    );
    expect(refused.message).toBe('GraphQL: Could not resolve');
  });

  it('reads my latest review of each, and no one else’s', async () => {
    const review = (login: string, state: string, submittedAt: string) => ({
      author: { login },
      state,
      submittedAt,
    });
    const found = await Effect.runPromise(
      pullRequestsIn(
        JSON.stringify([
          listed(1, {
            latestReviews: [
              review('me', 'COMMENTED', '2026-12-01T10:00:00Z'),
              review('me', 'APPROVED', '2026-12-02T10:00:00Z'),
              review('someone', 'CHANGES_REQUESTED', '2026-12-03T10:00:00Z'),
            ],
          }),
          listed(2, {
            latestReviews: [
              review('someone', 'APPROVED', '2026-12-02T10:00:00Z'),
              review('me', 'DISMISSED', '2026-12-02T10:00:00Z'),
              review('me', 'PENDING', '2026-12-02T11:00:00Z'),
            ],
          }),
          listed(3, {}),
          listed(4, {
            latestReviews: [
              review('me', 'CHANGES_REQUESTED', '2026-12-04T10:00:00Z'),
            ],
          }),
        ]),
        'me',
      ),
    );
    expect(
      Object.fromEntries(
        found.map(({ number, myReview }) => [number, myReview]),
      ),
    ).toEqual({
      1: { verdict: 'approved', at: Date.parse('2026-12-02T10:00:00Z') },
      2: null,
      3: null,
      4: {
        verdict: 'changes-requested',
        at: Date.parse('2026-12-04T10:00:00Z'),
      },
    });
  });
});
