import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Actor } from '@kestack/kabuki';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { AppStorage } from '../services/app-storage/contract/index.ts';
import { Downloads as DownloadsService } from '../services/downloads/contract/index.ts';
import {
  Account,
  AccountAsk,
  Connection,
  Connections,
  Downloads,
  Who,
} from './shared/index.ts';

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

const Apps = Schema.Array(Schema.String).annotate({ examples: [['todos']] });

export const CloudUiShape = Actor.define('CloudUi', {
  description:
    'Connect as the User sees it: signs them in and out, and while they are signed in keeps their Computers connected and shows their tabs',
  requires: [Accounts, AppStorage, DownloadsService, ReplicaStorage],
  state: {
    Checking: {},
    Unchecked: { why: Why },
    SignedOut: { why: Schema.NullOr(Why), notCleared: Schema.NullOr(Why) },
    SigningIn: {},
    SignedIn: {
      who: SomeWho,
      connections: Connections,
      downloads: Downloads,
      asked: Schema.NullOr(AccountAsk),
      problem: Schema.NullOr(Why),
    },
    SigningOut: { who: SomeWho, isAll: Schema.Boolean, apps: Apps },
    Clearing: {
      leaving: Schema.Array(Account),
      apps: Apps,
      next: Schema.NullOr(SomeWho),
    },
  },
  message: {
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
    ConnectionSaid: {
      computerId: Schema.String.annotate({ examples: ['ada-macbook'] }),
      connection: Connection,
    },
    DownloadsTold: { downloads: Downloads },
    AccountAsked: { ask: AccountAsk, apps: Apps },
    AccountChanged: { problem: Schema.NullOr(Why) },
    SignOutFailed: { why: Why },
    Cleared: { why: Schema.NullOr(Why) },
  },
});
