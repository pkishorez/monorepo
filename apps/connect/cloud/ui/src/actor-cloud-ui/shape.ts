import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Actor } from '@kestack/kabuki';
import { Downloads } from '@kestack/plugin-downloads';
import { Voice } from '@kestack/plugin-voice';
import { Replica, ReplicaStorage } from '@kestack/replica-toolkit';
import { ReduceMotion } from '../replica/index.ts';
import { Account, AccountAsk, Who } from './shared/index.ts';

const ada = {
  id: 'ada',
  email: 'ada@kestack.test',
  name: 'Ada',
  image: null,
};
const grace = {
  id: 'grace',
  email: 'grace@kestack.test',
  name: 'Grace',
  image: null,
};

const SomeWho = Who.annotate({
  examples: [
    { account: ada, accounts: [ada, grace], switchingTo: null },
    { account: grace, accounts: [grace], switchingTo: null },
  ],
});

const Why = Schema.String.annotate({
  examples: ['The sign-in page could not be reached'],
});

export const CloudUiShape = Actor.define('CloudUi', {
  description:
    'The page Connect opens in: signs the User in and out, shows the Connect their account is on, and keeps nothing on this device of an account that is not signed in',
  requires: [
    Accounts,
    Downloads,
    ReplicaStorage,
    Voice,
    ...Replica.requires(ReduceMotion),
  ],
  input: { startsCovered: Schema.Boolean },
  model: {
    startsCovered: Schema.Boolean,
    signedIn: Schema.NullOr(Schema.Array(Schema.String)),
  },
  state: {
    Checking: { isNew: Schema.Boolean },
    Unchecked: { why: Why, isTrying: Schema.Boolean },
    SignedOut: { why: Schema.NullOr(Why), notCleared: Schema.NullOr(Why) },
    SigningIn: {},
    SignedIn: {
      who: SomeWho,
      asked: Schema.NullOr(AccountAsk),
      problem: Schema.NullOr(Why),
    },
    SigningOut: { who: SomeWho, isAll: Schema.Boolean },
    Clearing: {
      leaving: Schema.Array(Account),
      next: Schema.NullOr(SomeWho),
    },
  },
  message: {
    AccountsSeen: {
      ids: Schema.Array(Schema.String).annotate({
        examples: [['ada', 'grace'], ['grace'], []],
      }),
    },
    NobodyRemembered: {},
    SignedInSeen: { who: SomeWho },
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
    AccountAsked: { ask: AccountAsk },
    AccountChanged: { problem: Schema.NullOr(Why) },
    SignOutFailed: { why: Why },
    Cleared: { why: Schema.NullOr(Why) },
  },
});
