import { Schema } from 'effect';
import { Accounts } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';

const { problem: _, ...fields } = Accounts.fields;

export const Who = Schema.Struct(fields);

export type Who = typeof Who.Type;

export const Account = Who.fields.account;

export type Account = typeof Account.Type;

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
