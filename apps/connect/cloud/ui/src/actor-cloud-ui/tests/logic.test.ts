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
    names.includes('signOut') === (state._tag === 'SigningOut')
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
      notSignedOut: null,
    });
    s.childEmit('tabs', ada.email, { _tag: 'SignOutAsked' }).expectRunning(
      'signOut',
    );
    s.send({ _tag: 'SignedOutSeen' });
    expect(s.state).toEqual({ _tag: 'SignedOut', why: null });
  });

  it('says why a sign-in failed', () => {
    const s = start();
    s.send({ _tag: 'SignedOutSeen' }).send({ _tag: 'SignInAsked' });
    s.resolve('signIn', { _tag: 'SignInEnded', why: 'No answer' });
    expect(s.state).toEqual({ _tag: 'SignedOut', why: 'No answer' });
  });

  it('stays signed in when signing out failed', () => {
    const s = start();
    s.send({ _tag: 'SignedInSeen', account: ada });
    s.send({ _tag: 'SignOutAsked' });
    s.resolve('signOut', { _tag: 'SignOutFailed', why: 'No answer' });
    expect(s.state).toEqual({
      _tag: 'SignedIn',
      account: ada,
      connections: {},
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
      notSignedOut: null,
    });
    expect(() =>
      s.childEmit('tabs', ada.email, { _tag: 'SignOutAsked' }),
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
