import { Schema } from 'effect';

export const Account = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  name: Schema.String,
  image: Schema.NullOr(Schema.String),
});

export type Account = typeof Account.Type;

export const Who = Schema.Struct({
  account: Account,
  accounts: Schema.Array(Account),
  switchingTo: Schema.NullOr(Schema.String),
});

export type Who = typeof Who.Type;

export const isStillThere = (now: Who, { account }: Who) =>
  now.accounts.some(({ id }) => id === account.id);

export const AccountAsk = Schema.Union([
  Schema.TaggedStruct('Add', {}),
  Schema.TaggedStruct('SwitchTo', { id: Schema.String }),
  Schema.TaggedStruct('SignOut', {}),
  Schema.TaggedStruct('SignOutAll', {}),
]).annotate({
  examples: [
    { _tag: 'Add' },
    { _tag: 'SwitchTo', id: 'grace' },
    { _tag: 'SignOut' },
    { _tag: 'SignOutAll' },
  ],
});

export type AccountAsk = typeof AccountAsk.Type;

export const AccountAsked = Schema.Struct({ ask: AccountAsk }).annotate({
  title: 'Change accounts',
  description:
    'Adds an account on this device, shows another one, or signs out of the one shown or of all.',
});
