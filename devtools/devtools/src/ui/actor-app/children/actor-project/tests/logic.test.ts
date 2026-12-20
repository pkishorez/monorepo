import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Branch } from '../../../../../server/rpc/contract/index.js';
import { Project } from '../index.js';
import { branchRowsOf, compareSourceOf, shortOf } from '../shared/index.js';

type Steps = Effect.Success<ReturnType<typeof Story.make<typeof Project>>>;

const story = <A>(use: (s: Steps) => A) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(Project, { props: { id: 'kestack' } }), use),
    ),
  );

const SHA = 'cfbbb28'.padEnd(40, '0');

describe('Project', () => {
  it('opens on the pull requests waiting on me', () =>
    story((s) => {
      expect(s.model.tab).toBe('pullRequests');
      expect(s.model.filter).toBe('waiting');
    }));

  it('compares a branch with the one it grew from, at their tips', () =>
    story((s) => {
      s.send({ _tag: 'CompareAsked', base: 'main', head: 'feat/a' });
      expect(s.model.tab).toBe('compare');
      expect(compareSourceOf(s)).toEqual({
        _tag: 'Compare',
        base: 'main',
        head: 'feat/a',
      });
    }));

  it('narrows Head to one commit, then to that commit alone', () =>
    story((s) => {
      s.send({ _tag: 'CompareAsked', base: 'main', head: 'feat/a' })
        .send({ _tag: 'CommitChosen', side: 'head', commit: SHA })
        .send({ _tag: 'OneCommitAsked' });
      expect(compareSourceOf(s)).toEqual({
        _tag: 'Compare',
        base: `${SHA}^`,
        head: SHA,
      });
      expect(shortOf(`${SHA}^`)).toBe('cfbbb28^');
    }));

  it('asks nothing of one commit while Head follows its tip', () =>
    story((s) => {
      s.send({ _tag: 'CompareAsked', base: 'main', head: 'feat/a' }).send({
        _tag: 'OneCommitAsked',
      });
      expect(s.model.base).toEqual({ branch: 'main', commit: null });
    }));

  it('swaps Base and Head, with the commits they are narrowed to', () =>
    story((s) => {
      s.send({ _tag: 'CompareAsked', base: 'main', head: 'feat/a' })
        .send({ _tag: 'CommitChosen', side: 'head', commit: SHA })
        .send({ _tag: 'Swapped' });
      expect(s.model.base).toEqual({ branch: 'feat/a', commit: SHA });
      expect(s.model.head).toEqual({ branch: 'main', commit: null });
    }));

  it('opens a review by its route', () =>
    story((s) => {
      s.send({
        _tag: 'ReviewAsked',
        source: { _tag: 'PullRequest', number: 214 },
      });
      expect(s.running).toHaveLength(1);
      s.expectRunning(s.running[0]!.name);
    }));
});

const DAY = 24 * 60 * 60 * 1000;
const NOW = 100 * DAY;

const branch = (
  name: string,
  parent: string | null,
  how: Partial<Branch> = {},
): Branch => ({
  name,
  remote: false,
  upstream: null,
  parent,
  against: parent,
  ahead: 1,
  behind: 0,
  worktree: null,
  main: false,
  merged: false,
  committedAt: NOW - DAY,
  ...how,
});

describe('branchRowsOf', () => {
  const branches = [
    branch('fix/old', 'main', { merged: true, committedAt: NOW - 40 * DAY }),
    branch('feat/b', 'feat/a', { committedAt: NOW - 2 * DAY }),
    branch('main', null, { main: true, against: 'origin/main', ahead: 0 }),
    branch('feat/a', 'main', { ahead: 3, behind: 2 }),
  ];

  it('draws each branch under the one it grew from, newest first', () => {
    expect(
      branchRowsOf(branches, { hideMerged: false, text: '' }, NOW).map(
        ({ lead, branch: { name } }) => `${lead}${name}`,
      ),
    ).toEqual(['main', '├─feat/a', '│  └─feat/b', '└─fix/old']);
  });

  it('says how far each is from the one it is measured against, and which are stale', () => {
    const rows = branchRowsOf(branches, { hideMerged: false, text: '' }, NOW);
    expect(rows.map(({ caption }) => caption.split(' · ')[0])).toEqual([
      'origin/main',
      '3 ahead',
      '1 ahead of feat/a',
      '1 ahead of main',
    ]);
    expect(
      rows.filter(({ stale }) => stale).map(({ branch: b }) => b.name),
    ).toEqual(['fix/old']);
  });

  it('hides the merged ones, and puts a branch whose parent is filtered out at the top', () => {
    expect(
      branchRowsOf(branches, { hideMerged: true, text: 'feat/b' }, NOW).map(
        ({ lead, branch: { name } }) => `${lead}${name}`,
      ),
    ).toEqual(['feat/b']);
    expect(
      branchRowsOf(branches, { hideMerged: true, text: '' }, NOW).some(
        ({ branch: b }) => b.merged,
      ),
    ).toBe(false);
  });
});
