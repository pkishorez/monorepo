import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { CloudUi } from '../index.ts';

const ada = {
  id: 'ada',
  email: 'ada@kestack.test',
  name: 'Ada',
  image: null,
};

const grace = {
  id: 'grace',
  email: 'grace@kestack.test',
  name: 'Grace',
  image: null,
};

const adaAlone = { account: ada, accounts: [ada], switchingTo: null };
const adaFirst = { account: ada, accounts: [ada, grace], switchingTo: null };
const graceFirst = { ...adaFirst, account: grace };
const graceAlone = { account: grace, accounts: [grace], switchingTo: null };

const signedIn = { connections: {}, downloads: [], asked: null, problem: null };

const start = () => Story.start(CloudUi, {});

interface Seen {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}

const leavesOnlyWhenAsked = ({ state, running }: Seen) => {
  const names = running.map(({ name }) => name);
  return (
    names.includes('accounts') &&
    names.includes('check') === (state._tag === 'Checking') &&
    names.includes('signIn') === (state._tag === 'SigningIn') &&
    names.includes('signOut') === (state._tag === 'SigningOut') &&
    names.includes('clear') === (state._tag === 'Clearing')
  );
};

describe('CloudUi', () => {
  it('signs in, and out again', () => {
    const s = start();
    s.send({ _tag: 'SignedOutSeen' }).send({ _tag: 'SignInAsked' });
    s.expectRunning('signIn');
    s.send({ _tag: 'SignedInSeen', who: adaAlone });
    expect(s.state).toEqual({
      _tag: 'SignedIn',
      ...signedIn,
      who: adaAlone,
    });
    s.childEmit('tabs', ada.email, {
      _tag: 'AccountAsked',
      ask: { _tag: 'SignOut' },
      apps: ['todos'],
    }).expectRunning('signOut');
    s.send({ _tag: 'SignedOutSeen' });
    expect(s.state).toEqual({
      _tag: 'Clearing',
      leaving: [ada],
      apps: ['todos'],
      next: null,
    });
    s.resolve('clear', { _tag: 'Cleared', why: null });
    expect(s.state).toEqual({
      _tag: 'SignedOut',
      why: null,
      notCleared: null,
    });
  });

  it('says so when it could not delete what this device kept', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaAlone });
    s.send({ _tag: 'AccountAsked', ask: { _tag: 'SignOut' }, apps: [] }).send({
      _tag: 'SignedOutSeen',
    });
    s.resolve('clear', { _tag: 'Cleared', why: 'No answer' });
    expect(s.state).toEqual({
      _tag: 'SignedOut',
      why: null,
      notCleared: 'No answer',
    });
  });

  it('deletes nothing when a sign-in only ran out', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaAlone });
    s.send({ _tag: 'SignedOutSeen' });
    expect(s.state).toEqual({
      _tag: 'SignedOut',
      why: null,
      notCleared: null,
    });
  });

  it('says why a sign-in failed', () => {
    const s = start();
    s.send({ _tag: 'SignedOutSeen' }).send({ _tag: 'SignInAsked' });
    s.resolve('signIn', { _tag: 'SignInEnded', why: 'No answer' });
    expect(s.state).toEqual({
      _tag: 'SignedOut',
      why: 'No answer',
      notCleared: null,
    });
  });

  it('stays signed in when signing out failed', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaAlone });
    s.send({ _tag: 'AccountAsked', ask: { _tag: 'SignOut' }, apps: ['todos'] });
    s.resolve('signOut', { _tag: 'SignOutFailed', why: 'No answer' });
    expect(s.state).toEqual({
      _tag: 'SignedIn',
      ...signedIn,
      who: adaAlone,
      problem: 'You are still signed in: No answer',
    });
  });

  it('signs out of one account, clears it, and only then shows the next', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaFirst });
    s.send({ _tag: 'AccountAsked', ask: { _tag: 'SignOut' }, apps: ['todos'] });
    s.send({ _tag: 'SignedInSeen', who: adaFirst });
    expect(s.state._tag).toBe('SigningOut');
    s.send({ _tag: 'SignedInSeen', who: graceAlone });
    expect(s.state).toEqual({
      _tag: 'Clearing',
      leaving: [ada],
      apps: ['todos'],
      next: graceAlone,
    });
    s.resolve('clear', { _tag: 'Cleared', why: 'No answer' });
    expect(s.state).toEqual({
      _tag: 'SignedIn',
      ...signedIn,
      who: graceAlone,
      problem:
        'Some data of ada@kestack.test is still on this device: No answer',
    });
  });

  it('signs out of all accounts, and clears them all', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaFirst });
    s.send({ _tag: 'AccountAsked', ask: { _tag: 'SignOutAll' }, apps: [] });
    s.send({ _tag: 'SignedOutSeen' });
    expect(s.state).toEqual({
      _tag: 'Clearing',
      leaving: [ada, grace],
      apps: [],
      next: null,
    });
  });

  it('shows another account, and clears nothing', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaFirst });
    s.send({
      _tag: 'AccountAsked',
      ask: { _tag: 'SwitchTo', id: 'grace' },
      apps: [],
    });
    s.send({
      _tag: 'SignedInSeen',
      who: { ...adaFirst, switchingTo: 'grace' },
    });
    s.send({ _tag: 'SignedInSeen', who: graceFirst });
    s.resolve('switchTo', { _tag: 'AccountChanged', problem: null });
    expect(s.state).toEqual({ _tag: 'SignedIn', ...signedIn, who: graceFirst });
  });

  it('adds an account, and shows it', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaAlone });
    s.send({ _tag: 'AccountAsked', ask: { _tag: 'Add' }, apps: [] });
    s.expectRunning('addAccount');
    s.send({ _tag: 'SignedInSeen', who: graceFirst });
    s.resolve('addAccount', { _tag: 'AccountChanged', problem: null });
    expect(s.state).toEqual({ _tag: 'SignedIn', ...signedIn, who: graceFirst });
  });

  it('says why another account could not be shown', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaFirst });
    s.send({
      _tag: 'AccountAsked',
      ask: { _tag: 'SwitchTo', id: 'grace' },
      apps: [],
    });
    s.resolve('switchTo', {
      _tag: 'AccountChanged',
      problem: 'Couldn’t switch',
    });
    expect(s.state).toMatchObject({ _tag: 'SignedIn', who: adaFirst });
    expect(s.state).toMatchObject({ problem: 'Couldn’t switch' });
  });

  it('says why it could not check, and checks again when asked', () => {
    const s = start();
    s.resolve('check', { _tag: 'CheckFailed', why: 'No answer' });
    expect(s.state).toEqual({ _tag: 'Unchecked', why: 'No answer' });
    s.send({ _tag: 'CheckAsked' }).expectRunning('check');
  });

  it('keeps what a Computer said last while its connection is broken', () => {
    const seen = { apps: [], leftBehind: ['todos'] };
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaAlone });
    s.childEmit('connections', ada.email, {
      _tag: 'Said',
      computerId: 'ada-macbook',
      connection: { link: 'Online', seen },
    }).childEmit('connections', ada.email, {
      _tag: 'Said',
      computerId: 'ada-macbook',
      connection: { link: 'Unreached', seen: null },
    });
    expect(s.state).toEqual({
      _tag: 'SignedIn',
      ...signedIn,
      who: adaAlone,
      connections: { 'ada-macbook': { link: 'Unreached', seen } },
    });
  });

  it('starts afresh when another account signs in', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', who: adaAlone });
    s.childEmit('connections', ada.email, {
      _tag: 'Said',
      computerId: 'ada-macbook',
      connection: { link: 'Unreached', seen: null },
    });
    s.send({ _tag: 'SignedInSeen', who: graceAlone });
    expect(s.state).toEqual({
      _tag: 'SignedIn',
      ...signedIn,
      who: graceAlone,
    });
    expect(() =>
      s.childEmit('tabs', ada.email, {
        _tag: 'AccountAsked',
        ask: { _tag: 'SignOut' },
        apps: ['todos'],
      }),
    ).toThrow();
  });

  it('signs in or out only when asked, in random Stories', () =>
    Effect.runPromise(
      Story.check(CloudUi, {}, { invariant: leavesOnlyWhenAsked, runs: 200 }),
    ));

  it('signs in or out only when asked, in every Story', () => {
    expect(
      Story.explore(CloudUi, {}, { invariant: leavesOnlyWhenAsked, depth: 12 })
        .closed,
    ).toBe(true);
  });
});
