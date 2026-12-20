import { describe, expect, it } from 'vitest';
import type { PullRequest } from '../../../server/rpc/contract/index.js';
import { pullRequestRowOf } from '../shared/index.js';

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse('2026-12-20T12:00:00Z');

const pullRequest = (how: Partial<PullRequest> = {}): PullRequest => ({
  number: 214,
  title: 'Connect v2',
  author: 'grace',
  avatar: 'https://github.com/grace.png?size=72',
  head: 'feat/connect-v2',
  base: 'main',
  headOid: 'a'.repeat(40),
  createdAt: NOW - 50 * HOUR,
  updatedAt: NOW - 2 * HOUR,
  draft: false,
  files: 47,
  added: 4210,
  removed: 3880,
  url: 'https://github.com/kestack/kestack/pull/214',
  requested: false,
  assigned: false,
  mine: false,
  asked: null,
  decision: null,
  checks: null,
  progress: null,
  myReview: null,
  ...how,
});

describe('a pull request row', () => {
  it('says who opened it, its branches, size, and when it was opened and updated', () => {
    const row = pullRequestRowOf(pullRequest({ draft: true }), NOW);
    expect(row).toMatchObject({
      number: '#214',
      title: 'Connect v2',
      draft: true,
      author: 'grace',
      avatar: 'https://github.com/grace.png?size=72',
      asked: null,
      branches: 'feat/connect-v2 → main',
      added: '+4.2k',
      removed: '−3.9k',
      files: '47 files',
      decision: null,
      checks: null,
    });
    expect(row.updated.said).toBe('updated 2h ago');
    expect(row.opened.said).toBe('opened 2 days ago');
    expect(row.updated.at).toBe('2026-12-20T10:00:00.000Z');
    expect(pullRequestRowOf(pullRequest({ files: 1 }), NOW).files).toBe(
      '1 file',
    );
    expect(pullRequestRowOf(pullRequest({ author: '' }), NOW).author).toBe(
      'someone',
    );
  });

  it('says why it is on my list, who put it there and when, or just why when GitHub does not say', () => {
    const asked = { by: 'linus', at: NOW - 3 * HOUR };
    expect(
      pullRequestRowOf(pullRequest({ requested: true, asked }), NOW).asked,
    ).toBe('Review requested by linus 3h ago');
    expect(
      pullRequestRowOf(pullRequest({ assigned: true, asked }), NOW).asked,
    ).toBe('Assigned by linus 3h ago');
    expect(
      pullRequestRowOf(
        pullRequest({ assigned: true, asked: { by: null, at: asked.at } }),
        NOW,
      ).asked,
    ).toBe('Assigned 3h ago');
    expect(pullRequestRowOf(pullRequest({ requested: true }), NOW).asked).toBe(
      'Review requested',
    );
    expect(pullRequestRowOf(pullRequest({ assigned: true }), NOW).asked).toBe(
      'Assigned',
    );
    expect(pullRequestRowOf(pullRequest({ mine: true }), NOW).asked).toBeNull();
  });

  it('shows how far my review is: not started, partly, changed since, or reviewed', () => {
    const progressOf = (progress: PullRequest['progress']) =>
      pullRequestRowOf(pullRequest({ progress }), NOW).progress;
    expect(progressOf(null)).toEqual({ _tag: 'NotStarted' });
    expect(progressOf({ total: 47, reviewed: 18, changed: 0 })).toEqual({
      _tag: 'Reviewing',
      reviewed: 18,
      total: 47,
      said: '18 / 47 reviewed',
      changed: null,
    });
    expect(progressOf({ total: 47, reviewed: 18, changed: 3 })).toEqual({
      _tag: 'Reviewing',
      reviewed: 18,
      total: 47,
      said: '18 / 47 reviewed',
      changed: {
        said: '3 changed',
        full: '3 files changed since you reviewed them',
      },
    });
    expect(progressOf({ total: 47, reviewed: 47, changed: 0 })).toEqual({
      _tag: 'Reviewed',
    });
    expect(progressOf({ total: 0, reviewed: 0, changed: 0 })).toMatchObject({
      _tag: 'Reviewing',
    });
  });

  it('names GitHub’s review decision and the checks', () => {
    const row = pullRequestRowOf(
      pullRequest({ decision: 'changes-requested', checks: 'failing' }),
      NOW,
    );
    expect(row.decision).toEqual({
      tag: 'changes-requested',
      said: 'Changes requested',
    });
    expect(row.checks).toEqual({ tag: 'failing', said: 'Checks fail' });
  });

  it('says what I last sent GitHub about it, and when', () => {
    const myReviewOf = (myReview: PullRequest['myReview']) =>
      pullRequestRowOf(pullRequest({ myReview }), NOW).myReview;
    expect(myReviewOf(null)).toBeNull();
    expect(myReviewOf({ verdict: 'approved', at: NOW - 10_000 })).toMatchObject(
      { tag: 'approved', said: 'You approved', ago: 'just now' },
    );
    expect(
      myReviewOf({ verdict: 'changes-requested', at: NOW - 3 * HOUR }),
    ).toMatchObject({ said: 'You requested changes', ago: '3h ago' });
    expect(myReviewOf({ verdict: 'commented', at: NOW })?.said).toBe(
      'You commented',
    );
  });
});
