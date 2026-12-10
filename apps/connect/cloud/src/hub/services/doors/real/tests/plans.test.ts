import { describe, expect, it } from 'vitest';
import {
  delivered,
  keepAccounts,
  keepComputers,
  type Known,
  knownTo,
  opened,
} from '../plans.ts';

const ADA = 'ada';
const GRACE = 'grace';

const both: Known = opened(opened([], 'todos', ADA), 'todos', GRACE);

describe('a door', () => {
  it('is known only to the accounts that opened it', () => {
    const doors = opened(both, 'bookmarks', GRACE);
    expect(knownTo(doors, ADA)).toEqual(['todos']);
    expect(knownTo(doors, GRACE)).toEqual(['bookmarks', 'todos']);
  });

  it('is owed the Computers an account keeps, once', () => {
    const once = keepComputers(both, 'todos', ADA, ['mini', 'air']);
    const twice = keepComputers(once, 'todos', ADA, ['air', 'mini']);
    expect(twice).toEqual(once);
    expect(once[0]!.owed).toEqual([
      { _tag: 'Computers', account: ADA, keep: ['air', 'mini'] },
    ]);
  });

  it('is never told of an account that never opened it', () => {
    expect(keepComputers(both, 'todos', 'eve', [])).toEqual(both);
    expect(keepComputers(both, 'bookmarks', ADA, [])).toEqual(both);
  });

  it('is not told again what it was already told', () => {
    const plan = { _tag: 'Computers', account: ADA, keep: ['mini'] } as const;
    const sent = delivered(
      keepComputers(both, 'todos', ADA, ['mini']),
      'todos',
      plan,
    );
    expect(sent[0]!.owed).toEqual([]);
    expect(keepComputers(sent, 'todos', ADA, ['mini'])).toEqual(sent);
    expect(keepComputers(sent, 'todos', ADA, [])[0]!.owed).toEqual([
      { _tag: 'Computers', account: ADA, keep: [] },
    ]);
  });

  it('takes back an owed plan when the door already keeps what is asked', () => {
    const mini = { _tag: 'Computers', account: ADA, keep: ['mini'] } as const;
    const sent = delivered(
      keepComputers(both, 'todos', ADA, ['mini']),
      'todos',
      mini,
    );
    const back = keepComputers(
      keepComputers(sent, 'todos', ADA, []),
      'todos',
      ADA,
      ['mini'],
    );
    expect(back[0]!.owed).toEqual([]);
    expect(back[0]!.sent).toEqual([mini]);
  });

  it('keeps only the newest plan for each account', () => {
    const doors = keepComputers(
      keepComputers(both, 'todos', ADA, ['mini']),
      'todos',
      ADA,
      [],
    );
    expect(doors[0]!.owed).toEqual([
      { _tag: 'Computers', account: ADA, keep: [] },
    ]);
  });
});

describe('signing out', () => {
  it('owes each door the accounts it may keep, naming only its own', () => {
    const doors = keepAccounts(opened(both, 'bookmarks', GRACE), [GRACE]);
    expect(doors.map(({ plugin, owed }) => ({ plugin, owed }))).toEqual([
      { plugin: 'todos', owed: [{ _tag: 'Accounts', keep: [GRACE] }] },
      { plugin: 'bookmarks', owed: [] },
    ]);
  });

  it('drops the Computers plans of an account signed out', () => {
    const doors = keepAccounts(keepComputers(both, 'todos', ADA, []), [GRACE]);
    expect(doors[0]!.owed).toEqual([{ _tag: 'Accounts', keep: [GRACE] }]);
  });

  it('widens an owed plan when an account opens the door again', () => {
    const doors = opened(keepAccounts(both, [GRACE]), 'todos', ADA);
    expect(doors[0]!.owed).toEqual([{ _tag: 'Accounts', keep: [ADA, GRACE] }]);
  });

  it('keeps an account that opened the door while an older plan was on its way', () => {
    const owed = keepAccounts(both, [GRACE]);
    const reopened = opened(owed, 'todos', ADA);
    const doors = delivered(reopened, 'todos', {
      _tag: 'Accounts',
      keep: [GRACE],
    });
    expect(doors[0]!.accounts).toEqual([ADA, GRACE]);
    expect(doors[0]!.owed).toEqual([{ _tag: 'Accounts', keep: [ADA, GRACE] }]);
  });

  it('forgets a door once it was told to keep no account', () => {
    const doors = keepAccounts(both, []);
    expect(delivered(doors, 'todos', { _tag: 'Accounts', keep: [] })).toEqual(
      [],
    );
  });

  it('forgets an account once its door was told so', () => {
    const doors = delivered(keepAccounts(both, [GRACE]), 'todos', {
      _tag: 'Accounts',
      keep: [GRACE],
    });
    expect(doors).toEqual([
      { plugin: 'todos', accounts: [GRACE], owed: [], sent: [] },
    ]);
  });
});
