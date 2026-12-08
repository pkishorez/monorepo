import type { InstanceOf } from '@kestack/kabuki/types';
import { describe, expect, it } from 'vitest';
import {
  init,
  signedInUpdates,
  signedOutUpdates,
  updates,
} from '../logic/index.ts';
import type { DeviceShape } from '../logic/shared/index.ts';

type State = InstanceOf<typeof DeviceShape>['state'];

type Answer = {
  readonly state?: State;
  readonly command?: { readonly name: string; readonly args: unknown };
};

const who = (id: string) => ({
  id,
  name: id,
  email: `${id}@example.com`,
  image: null,
});

const timedOut = {
  action: 'google' as const,
  reason: 'Google didn’t answer in time.',
};

const call = (update: unknown, message: object, state: State) =>
  (update as (...given: ReadonlyArray<unknown>) => Answer)(message, { state });

const changed = (
  next: {
    readonly active: string | null;
    readonly verified?: boolean;
    readonly others: ReadonlyArray<string> | null;
  },
  state: State = { _tag: 'Checking' },
) =>
  call(
    updates.AccountsChanged,
    {
      _tag: 'AccountsChanged',
      active: next.active === null ? null : who(next.active),
      verified: next.verified ?? true,
      others: next.others === null ? null : next.others.map(who),
    },
    state,
  );

const signedOut = (
  ids: ReadonlyArray<string>,
  busy: string | null = null,
  failed: typeof timedOut | null = null,
): State => ({ _tag: 'SignedOut', accounts: ids.map(who), busy, failed });

const signedIn = (
  id: string,
  busy: string | null = null,
  others: ReadonlyArray<string> = [],
): State => ({
  _tag: 'SignedIn',
  active: who(id),
  verified: true,
  others: others.map(who),
  busy,
  failed: null,
});

describe('Device', () => {
  it('opens Checking', () => {
    expect(init({} as never).state).toEqual({ _tag: 'Checking' });
  });

  it('stays Checking while nobody is known yet', () => {
    expect(changed({ active: null, others: null }).state).toEqual({
      _tag: 'Checking',
    });
  });

  it('shows a remembered account at once, not yet verified', () => {
    expect(
      changed({ active: 'ada', verified: false, others: null }).state,
    ).toEqual({
      _tag: 'SignedIn',
      active: who('ada'),
      verified: false,
      others: [],
      busy: null,
      failed: null,
    });
  });

  it('marks the account verified once the check answers', () => {
    const state = changed(
      { active: 'ada', others: ['grace'] },
      {
        _tag: 'SignedIn',
        active: who('ada'),
        verified: false,
        others: [],
        busy: null,
        failed: null,
      },
    ).state;
    expect(state).toMatchObject({ verified: true, others: [who('grace')] });
  });

  it('signs out to the accounts still signed in here', () => {
    expect(changed({ active: null, others: ['grace'] }).state).toEqual(
      signedOut(['grace']),
    );
  });

  it('keeps a sign-in in progress when the accounts change', () => {
    expect(
      changed({ active: null, others: [] }, signedOut([], 'google')).state,
    ).toEqual(signedOut([], 'google'));
  });

  it('forgets signing out once another account is active', () => {
    expect(
      changed({ active: 'grace', others: [] }, signedIn('ada', 'ada')).state,
    ).toMatchObject({ active: who('grace'), busy: null });
  });

  it('starts one sign-in with Google at a time', () => {
    const first = call(signedOutUpdates.GoogleChosen, {}, signedOut([]));
    expect(first.state).toEqual(signedOut([], 'google'));
    expect(first.command?.name).toBe('signInWithGoogle');
    expect(
      call(signedOutUpdates.GoogleChosen, {}, signedOut([], 'google')),
    ).toEqual({});
  });

  it('switches to an account still signed in here', () => {
    const answer = call(
      signedOutUpdates.AccountChosen,
      { id: 'grace' },
      signedOut(['grace'], null, timedOut),
    );
    expect(answer.state).toEqual(signedOut(['grace'], 'grace'));
    expect(answer.command).toMatchObject({
      name: 'switchTo',
      args: { id: 'grace' },
    });
  });

  it('shows why a sign-in failed', () => {
    expect(
      call(
        signedOutUpdates.SignInEnded,
        { failed: timedOut },
        signedOut([], 'google'),
      ).state,
    ).toEqual(signedOut([], null, timedOut));
  });

  it('signs the active account out once', () => {
    const answer = call(signedInUpdates.SignOutChosen, {}, signedIn('ada'));
    expect(answer.state).toEqual(signedIn('ada', 'ada'));
    expect(answer.command).toMatchObject({
      name: 'signOut',
      args: { id: 'ada' },
    });
    expect(
      call(signedInUpdates.SignOutChosen, {}, signedIn('ada', 'ada')),
    ).toEqual({});
  });

  it('lets sign-out be tried again once it ends', () => {
    expect(
      call(signedInUpdates.SignOutEnded, {}, signedIn('ada', 'ada')).state,
    ).toEqual(signedIn('ada'));
  });

  it('switches to another account signed in here, one action at a time', () => {
    const both = signedIn('ada', null, ['grace']);
    const answer = call(signedInUpdates.AccountChosen, { id: 'grace' }, both);
    expect(answer.state).toMatchObject({ busy: 'grace' });
    expect(answer.command).toMatchObject({
      name: 'switchTo',
      args: { id: 'grace' },
    });
    expect(call(signedInUpdates.AccountChosen, { id: 'cleo' }, both)).toEqual(
      {},
    );
    expect(
      call(
        signedInUpdates.SignOutAllChosen,
        {},
        signedIn('ada', 'grace', ['grace']),
      ),
    ).toEqual({});
  });

  it('signs every account out', () => {
    const answer = call(signedInUpdates.SignOutAllChosen, {}, signedIn('ada'));
    expect(answer.state).toEqual(signedIn('ada', 'all'));
    expect(answer.command?.name).toBe('signOutAll');
  });

  it('prunes every account once all are signed out, as asked', () => {
    expect(
      changed({ active: null, others: [] }, signedIn('ada', 'all')).command,
    ).toMatchObject({ name: 'pruneAccounts', args: { keep: [] } });
  });

  describe('the data of accounts signed out here', () => {
    it('is pruned once the accounts here are confirmed', () => {
      expect(changed({ active: 'ada', others: ['grace'] }).command).toEqual({
        name: 'pruneAccounts',
        args: { keep: ['ada', 'grace'] },
      });
      expect(changed({ active: null, others: ['grace'] }).command).toEqual({
        name: 'pruneAccounts',
        args: { keep: ['grace'] },
      });
    });

    it('is pruned of every account once nobody is signed in here', () => {
      expect(changed({ active: null, others: [] }).command).toEqual({
        name: 'pruneAccounts',
        args: { keep: [] },
      });
    });

    it('is kept while the accounts here are not confirmed', () => {
      expect(
        changed({ active: 'ada', verified: false, others: null }).command,
      ).toBeUndefined();
      expect(changed({ active: null, others: null }).command).toBeUndefined();
    });

    it('is pruned again only when the accounts here change', () => {
      expect(
        changed({ active: 'ada', others: [] }, signedIn('ada')).command,
      ).toBeUndefined();
      expect(
        changed({ active: null, others: [] }, signedOut([])).command,
      ).toBeUndefined();
      expect(
        changed({ active: 'grace', others: ['ada'] }, signedIn('ada')).command,
      ).toEqual({ name: 'pruneAccounts', args: { keep: ['grace', 'ada'] } });
    });

    it('is pruned on a sign-out asked here, and kept on any other until the next check', () => {
      expect(
        changed({ active: null, others: [] }, signedIn('ada', 'ada')).command,
      ).toEqual({ name: 'pruneAccounts', args: { keep: [] } });
      expect(
        changed({ active: null, others: [] }, signedIn('ada')).command,
      ).toBeUndefined();
    });
  });
});
