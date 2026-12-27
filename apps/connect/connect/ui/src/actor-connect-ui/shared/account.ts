import { Schema } from 'effect';
import {
  AccountAsk as Ask,
  Accounts,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';

const ADA = {
  id: 'ada',
  email: 'ada@kestack.test',
  name: 'Ada',
  image: null,
};

export const Who = Accounts.annotate({
  examples: [
    { account: ADA, accounts: [ADA], switchingTo: null, problem: null },
  ],
});

export type Who = typeof Who.Type;

export const Account = Who.fields.account;

export type Account = typeof Account.Type;

const AccountAsk = Ask.annotate({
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
