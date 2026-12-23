import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Actor } from '@kestack/kabuki';
import { Account, Connection, Connections } from './shared/index.ts';

const SomeAccount = Account.annotate({
  examples: [
    { id: 'ada', email: 'ada@kestack.test', name: 'Ada' },
    { id: 'grace', email: 'grace@kestack.test', name: 'Grace' },
  ],
});

const Why = Schema.String.annotate({
  examples: ['The sign-in page could not be reached'],
});

export const CloudUiShape = Actor.define('CloudUi', {
  description:
    'Connect as the User sees it: signs them in and out, and while they are signed in keeps their Computers connected and shows their tabs',
  requires: [Accounts],
  state: {
    Checking: {},
    Unchecked: { why: Why },
    SignedOut: { why: Schema.NullOr(Why) },
    SigningIn: {},
    SignedIn: {
      account: SomeAccount,
      connections: Connections,
      notSignedOut: Schema.NullOr(Why),
    },
    SigningOut: { account: SomeAccount },
  },
  message: {
    SignedInSeen: { account: SomeAccount },
    SignedOutSeen: {},
    CheckFailed: { why: Why },
    CheckAsked: Schema.Struct({}).annotate({
      title: 'Try again',
      description: 'Asks again who is signed in on this device.',
    }),
    SignInAsked: Schema.Struct({}).annotate({
      title: 'Continue with Google',
      description: 'Leaves for the sign-in page, and comes back signed in.',
    }),
    SignInEnded: { why: Schema.NullOr(Why) },
    ConnectionSaid: {
      computerId: Schema.String.annotate({ examples: ['ada-macbook'] }),
      connection: Connection,
    },
    SignOutAsked: {},
    SignOutFailed: { why: Why },
  },
});
