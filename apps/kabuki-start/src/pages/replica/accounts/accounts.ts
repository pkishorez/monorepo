import { Schema } from 'effect';

const Account = Schema.Struct({ id: Schema.String, email: Schema.String });

export const Caller = Schema.TaggedUnion({
  Checking: {},
  SignedOut: {},
  SignedIn: { active: Schema.String, accounts: Schema.Array(Account) },
});

export type Caller = typeof Caller.Type;

export const signedIn = ({
  account,
}: {
  readonly account:
    | { readonly _tag: 'Checking' | 'SignedOut' }
    | {
        readonly _tag: 'SignedIn';
        readonly active: { readonly id: string };
        readonly accounts: ReadonlyArray<typeof Account.Type>;
      };
}): Caller =>
  account._tag === 'SignedIn'
    ? {
        _tag: 'SignedIn',
        active: account.active.id,
        accounts: account.accounts.map(({ id, email }) => ({ id, email })),
      }
    : { _tag: account._tag };

interface Picking {
  readonly caller: Caller;
  readonly picked: string | null;
}

export const shown = ({ caller, picked }: Picking) =>
  caller._tag === 'SignedIn' ? (picked ?? caller.active) : null;

export const follow = ({ picked }: Picking, caller: Caller): Picking => ({
  caller,
  picked:
    caller._tag === 'SignedIn' &&
    picked !== caller.active &&
    caller.accounts.some(({ id }) => id === picked)
      ? picked
      : null,
});

export const show = (model: Picking, account: string): Picking =>
  follow({ ...model, picked: account }, model.caller);
