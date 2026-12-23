import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { CloudUi } from '../index.ts';

const ada = { id: 'ada', email: 'ada@kestack.test', name: 'Ada' };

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
    s.send({ _tag: 'SignedInSeen', account: ada });
    expect(s.state).toEqual({
      _tag: 'SignedIn',
      account: ada,
      connections: {},
      downloads: [],
      notSignedOut: null,
    });
    s.childEmit('tabs', ada.email, {
      _tag: 'SignOutAsked',
      apps: ['todos'],
    }).expectRunning('signOut');
    s.send({ _tag: 'SignedOutSeen' });
    expect(s.state).toEqual({
      _tag: 'Clearing',
      account: ada,
      apps: ['todos'],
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
    s.send({ _tag: 'SignedInSeen', account: ada });
    s.send({ _tag: 'SignOutAsked', apps: [] }).send({ _tag: 'SignedOutSeen' });
    s.resolve('clear', { _tag: 'Cleared', why: 'No answer' });
    expect(s.state).toEqual({
      _tag: 'SignedOut',
      why: null,
      notCleared: 'No answer',
    });
  });

  it('deletes nothing when a sign-in only ran out', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', account: ada });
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
    s.send({ _tag: 'SignedInSeen', account: ada });
    s.send({ _tag: 'SignOutAsked', apps: ['todos'] });
    s.resolve('signOut', { _tag: 'SignOutFailed', why: 'No answer' });
    expect(s.state).toEqual({
      _tag: 'SignedIn',
      account: ada,
      connections: {},
      downloads: [],
      notSignedOut: 'No answer',
    });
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
    s.send({ _tag: 'SignedInSeen', account: ada });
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
      account: ada,
      connections: { 'ada-macbook': { link: 'Unreached', seen } },
      downloads: [],
      notSignedOut: null,
    });
  });

  it('starts afresh when another account signs in', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', account: ada });
    s.childEmit('connections', ada.email, {
      _tag: 'Said',
      computerId: 'ada-macbook',
      connection: { link: 'Unreached', seen: null },
    });
    const grace = { id: 'grace', email: 'grace@kestack.test', name: 'Grace' };
    s.send({ _tag: 'SignedInSeen', account: grace });
    expect(s.state).toEqual({
      _tag: 'SignedIn',
      account: grace,
      connections: {},
      downloads: [],
      notSignedOut: null,
    });
    expect(() =>
      s.childEmit('tabs', ada.email, { _tag: 'SignOutAsked', apps: ['todos'] }),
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
