import { describe, expect, it } from 'vitest';
import { init, updates } from '../logic/index.ts';

const who = (id: string) => ({ id, name: id, email: `${id}@example.com` });

type Model = ReturnType<typeof init>['model'];

const heard = (
  model: Model,
  next: {
    readonly active: string | null;
    readonly signedIn: ReadonlyArray<string> | null;
  },
) =>
  (
    updates.AccountChanged as (...given: ReadonlyArray<unknown>) => {
      readonly model: Partial<Model>;
      readonly command?: { readonly name: string; readonly args: unknown };
    }
  )(
    {
      _tag: 'AccountChanged',
      who: next.active === null ? null : who(next.active),
      signedIn: next.signedIn,
    },
    { model },
  );

const signedIn = (...ids: ReadonlyArray<string>): Model => ({
  ...init({} as never).model,
  signedIn: ids,
});

describe('the Device, as Accounts sign in and out', () => {
  it('forgets what it keeps for an Account that signs out', () => {
    const after = heard(signedIn('ada', 'bob'), {
      active: 'bob',
      signedIn: ['bob'],
    });
    expect(after.model.signedIn).toEqual(['bob']);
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
    expect(after.model.signedIn).toBeUndefined();
  });

  it('forgets nothing when an Account signs in', () => {
    expect(
      heard(signedIn(), { active: 'ada', signedIn: ['ada'] }).command,
    ).toBeUndefined();
  });
});
