import { Schema } from 'effect';
import type { AccountsState } from '@kestack/auth-toolkit/client';

export const SWITCH_DELAY = 150;
export const SWITCH_MINIMUM = 300;

const Account = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  image: Schema.NullOr(Schema.String),
});

type Account = typeof Account.Type;

/** Who is signed in, as shown: while checking, the Account last seen here, if remembered. */
export const Shown = Schema.TaggedUnion({
  Checking: { last: Schema.NullOr(Account) },
  SignedOut: {},
  SignedIn: { active: Account, accounts: Schema.Array(Account) },
});

type Shown = typeof Shown.Type;

const Switching = Schema.Struct({
  id: Schema.String,
  since: Schema.Number,
  shownAt: Schema.NullOr(Schema.Number),
  next: Schema.NullOr(Shown),
});

export const Model = Schema.Struct({
  account: Shown,
  switching: Schema.NullOr(Switching),
  busy: Schema.NullOr(Schema.String),
  failed: Schema.NullOr(Schema.String),
  maxAccounts: Schema.Number,
});

type Model = typeof Model.Type;

const plain = ({ id, name, email, image }: Account): Account => ({
  id,
  name,
  email,
  image,
});

interface Now {
  readonly account: Shown;
  readonly switchingTo: string | null;
}

export const fromAccounts = (state: AccountsState): Now => ({
  account:
    state._tag === 'SignedIn'
      ? {
          _tag: 'SignedIn',
          active: plain(state.active),
          accounts: state.accounts.map(plain),
        }
      : state._tag === 'Checking'
        ? {
            _tag: 'Checking',
            last: state.last ? plain(state.last) : null,
          }
        : { _tag: 'SignedOut' },
  switchingTo:
    state._tag === 'SignedIn' ? (state.switchingTo?.id ?? null) : null,
});

const switched = (model: Model, account: Shown): Model => ({
  ...model,
  account,
  switching: null,
  busy: null,
});

export const changed = (
  model: Model,
  { account, switchingTo }: Now,
  at: number,
): Model => {
  const { switching } = model;
  if (switchingTo !== null)
    return {
      ...model,
      switching:
        switching?.id === switchingTo
          ? { ...switching, next: null }
          : { id: switchingTo, since: at, shownAt: null, next: null },
    };
  if (switching === null) return { ...model, account };
  return switching.shownAt !== null && at < switching.shownAt + SWITCH_MINIMUM
    ? { ...model, switching: { ...switching, next: account } }
    : switched(model, account);
};

export const switchDone = (model: Model): Model =>
  model.switching?.next ? switched(model, model.switching.next) : model;

export const idle = (model: Model) =>
  model.busy === null && model.switching === null;

/** What the app's pages read: who is signed in, and the Account a switch on screen makes active. */
export const current = (model: Model) => {
  const { account, switching } = model;
  return {
    account,
    switching:
      switching?.shownAt != null && account._tag === 'SignedIn'
        ? (account.accounts.find((each) => each.id === switching.id) ?? null)
        : null,
  };
};
