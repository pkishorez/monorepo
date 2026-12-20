import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';

import { isWanted } from '../../../rpc/contract/index.js';
import { accountsIn, firstReader } from '../real/accounts.js';
import { pullRequestsIn } from '../real/pull-requests.js';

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
  isDraft: false,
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
});
