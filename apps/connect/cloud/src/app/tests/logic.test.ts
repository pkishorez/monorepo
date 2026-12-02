import type { InstanceOf } from '@kestack/kabuki/types';
import { describe, expect, it } from 'vitest';
import { Router } from '@kestack/kabuki/routing';
import {
  init,
  signedInUpdates,
  signedOutUpdates,
  updates,
} from '../logic/index.ts';
import { type Device, router } from '../logic/shared/index.ts';

const who = (id: string) => ({ id, name: id, email: `${id}@example.com` });

type Model = InstanceOf<typeof Device>['model'];
type State = InstanceOf<typeof Device>['state'];

type Answer = {
  readonly model?: Partial<Model>;
  readonly state?: State;
  readonly command?: { readonly name: string; readonly args: unknown };
};

const call = (update: unknown, message: object, self: object) =>
  (update as (...given: ReadonlyArray<unknown>) => Answer)(message, self);

const heard = (
  model: Model,
  next: {
    readonly active: string | null;
    readonly signedIn: ReadonlyArray<string> | null;
    readonly others?: ReadonlyArray<string>;
  },
  state: State = { _tag: 'Opening' },
) =>
  call(
    updates.AccountChanged,
    {
      _tag: 'AccountChanged',
      who: next.active === null ? null : who(next.active),
      signedIn: next.signedIn,
      others: (next.others ?? []).map(who),
    },
    { model, state },
  );

const signedIn = (...ids: ReadonlyArray<string>): Model => ({
  ...init({} as never).model,
  signedIn: ids,
});

const asAda: Model = { ...signedIn('ada'), who: who('ada') };

const SIGNED_IN: State = { _tag: 'SignedIn', adding: null, addFailed: null };

const signedOut = (
  ids: ReadonlyArray<string>,
  busy: string | null = null,
  failed: string | null = null,
): State => ({ _tag: 'SignedOut', accounts: ids.map(who), busy, failed });

describe('the Device, as Accounts sign in and out', () => {
  it('forgets what it keeps for an Account that signs out', () => {
    const after = heard(signedIn('ada', 'bob'), {
      active: 'bob',
      signedIn: ['bob'],
    });
    expect(after.model?.signedIn).toEqual(['bob']);
    expect(after.command).toMatchObject({
      name: 'forget',
      args: { accounts: ['ada'] },
    });
  });

  it('forgets every Account when all sign out', () => {
    expect(
      heard(signedIn('ada', 'bob'), { active: null, signedIn: [] }).command,
    ).toMatchObject({ name: 'forget', args: { accounts: ['ada', 'bob'] } });
  });

  it('keeps what it has for an Account still signed in when the active one’s Sign-in ends', () => {
    const after = heard(signedIn('ada', 'bob'), {
      active: null,
      signedIn: ['bob'],
      others: ['bob'],
    });
    expect(after.command).toMatchObject({
      name: 'forget',
      args: { accounts: ['ada'] },
    });
  });

  it('forgets nothing on a switch to another Account', () => {
    const after = heard(signedIn('ada', 'bob'), {
      active: 'bob',
      signedIn: ['bob', 'ada'],
    });
    expect(after.command).toBeUndefined();
  });

  it('forgets nothing while the sign-in is checked, as when it opens offline', () => {
    const after = heard(signedIn('ada'), { active: 'ada', signedIn: null });
    expect(after.command).toBeUndefined();
    expect(after.model?.signedIn).toBeUndefined();
  });

  it('forgets nothing when an Account signs in', () => {
    expect(
      heard(signedIn(), { active: 'ada', signedIn: ['ada'] }).command,
    ).toBeUndefined();
  });
});

describe('what the Device shows, as who is signed in is heard', () => {
  it('opens, until it knows who is signed in', () => {
    expect(init({} as never).state).toEqual({ _tag: 'Opening' });
    expect(heard(signedIn(), { active: null, signedIn: null }).state).toEqual({
      _tag: 'Opening',
    });
  });

  it('shows the App at once for the Account remembered, before the check answers', () => {
    expect(heard(signedIn(), { active: 'ada', signedIn: null }).state).toEqual(
      SIGNED_IN,
    );
  });

  it('asks to sign in when nobody is active, offering the Accounts still signed in', () => {
    const after = heard(
      signedIn('ada', 'bob'),
      { active: null, signedIn: ['bob'], others: ['bob'] },
      SIGNED_IN,
    );
    expect(after.state).toEqual(signedOut(['bob']));
  });

  it('keeps a sign-in under way, and why the last one failed, through another answer', () => {
    const after = heard(
      signedIn('bob'),
      { active: null, signedIn: ['bob'], others: ['bob'] },
      signedOut(['bob'], 'google', 'Offline.'),
    );
    expect(after.state).toEqual(signedOut(['bob'], 'google', 'Offline.'));
  });

  it('shows the App once an Account is active', () => {
    expect(
      heard(
        signedIn('bob'),
        { active: 'bob', signedIn: ['bob'] },
        signedOut(['bob'], 'bob'),
      ).state,
    ).toEqual(SIGNED_IN);
  });

  it('keeps an add under way while the same Account stays signed in', () => {
    const adding: State = {
      _tag: 'SignedIn',
      adding: { plugin: 'video', computer: 'ada' },
      addFailed: null,
    };
    expect(
      heard(asAda, { active: 'ada', signedIn: ['ada'] }, adding).state,
    ).toEqual(adding);
  });

  it('drops an add and its failure when another Account becomes active', () => {
    const failed: State = {
      _tag: 'SignedIn',
      adding: null,
      addFailed: { plugin: 'video', reason: 'Offline.' },
    };
    expect(
      heard(asAda, { active: 'bob', signedIn: ['ada', 'bob'] }, failed).state,
    ).toEqual(SIGNED_IN);
  });
});

describe('the App, signed in', () => {
  it('lands where it is told, in place of the entry it opened on', () => {
    expect(
      call(
        signedInUpdates.Landed,
        { _tag: 'Landed', place: { _tag: 'Computers' } },
        { state: SIGNED_IN },
      ),
    ).toEqual({ command: Router.replace(router.Computers()) });
  });

  it('adds a Plugin to a Computer as its default Instance, once at a time', () => {
    const after = call(
      signedInUpdates.AddChosen,
      { _tag: 'AddChosen', plugin: 'video', computer: 'ada' },
      { model: asAda, state: SIGNED_IN },
    );
    expect(after.state).toEqual({
      _tag: 'SignedIn',
      adding: { plugin: 'video', computer: 'ada' },
      addFailed: null,
    });
    expect(after.command).toMatchObject({
      name: 'addPlugin',
      args: { computer: 'ada', plugin: 'video' },
    });
    expect(
      call(
        signedInUpdates.AddChosen,
        { _tag: 'AddChosen', plugin: 'video', computer: 'mini' },
        { model: asAda, state: after.state },
      ),
    ).toEqual({});
  });

  it('ignores an add that ends after another Account became active', () => {
    expect(
      call(
        signedInUpdates.AddEnded,
        { _tag: 'AddEnded', account: 'bob', plugin: 'video', failed: null },
        {
          model: asAda,
          state: {
            _tag: 'SignedIn',
            adding: { plugin: 'code', computer: 'ada' },
            addFailed: null,
          },
        },
      ),
    ).toEqual({});
  });

  it('says why an add failed, for the Plugin it was', () => {
    expect(
      call(
        signedInUpdates.AddEnded,
        {
          _tag: 'AddEnded',
          account: 'ada',
          plugin: 'video',
          failed: 'Offline.',
        },
        {
          model: asAda,
          state: {
            _tag: 'SignedIn',
            adding: { plugin: 'video', computer: 'ada' },
            addFailed: null,
          },
        },
      ).state,
    ).toEqual({
      _tag: 'SignedIn',
      adding: null,
      addFailed: { plugin: 'video', reason: 'Offline.' },
    });
  });
});

describe('the sign-in screen', () => {
  it('lets the User pick an Account still signed in while Google opens', () => {
    const after = call(
      signedOutUpdates.AccountChosen,
      { _tag: 'AccountChosen', id: 'bob' },
      { state: signedOut(['bob'], 'google') },
    );
    expect(after.state).toEqual(signedOut(['bob'], 'bob'));
    expect(after.command).toMatchObject({ name: 'switchTo' });
  });

  it('signs in with Google, once at a time', () => {
    const after = call(
      signedOutUpdates.GoogleChosen,
      { _tag: 'GoogleChosen' },
      { state: signedOut([], null, 'Offline.') },
    );
    expect(after.state).toEqual(signedOut([], 'google'));
    expect(after.command).toMatchObject({ name: 'signInWithGoogle' });
    expect(
      call(
        signedOutUpdates.GoogleChosen,
        { _tag: 'GoogleChosen' },
        { state: signedOut([], 'google') },
      ),
    ).toEqual({});
  });

  it('makes an Account still signed in the active one', () => {
    const after = call(
      signedOutUpdates.AccountChosen,
      { _tag: 'AccountChosen', id: 'bob' },
      { state: signedOut(['bob']) },
    );
    expect(after.state).toEqual(signedOut(['bob'], 'bob'));
    expect(after.command).toMatchObject({
      name: 'switchTo',
      args: { id: 'bob' },
    });
  });

  it('says why a sign-in failed, and lets the User try again', () => {
    expect(
      call(
        signedOutUpdates.SignInEnded,
        { _tag: 'SignInEnded', failed: "Couldn't sign in. Offline." },
        { state: signedOut([], 'google') },
      ).state,
    ).toEqual(signedOut([], null, "Couldn't sign in. Offline."));
  });
});
