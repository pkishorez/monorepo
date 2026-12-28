import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Actor } from '@kestack/kabuki';
import { Replica, ReplicaStorage } from '@kestack/replica-toolkit';
import { AboutTodos } from '../replica/index.ts';

export const WebsiteShape = Actor.define('Website', {
  description:
    'Our own website on the Todos API: shows the todos of whoever is signed in, and keeps nothing here of an account that is not',
  requires: [Accounts, ReplicaStorage, ...Replica.requires(AboutTodos)],
  data: { about: AboutTodos.data },
  model: { signedIn: Schema.NullOr(Schema.Array(Schema.String)) },
  state: {
    Checking: {},
    SignedOut: {},
    SignedIn: { account: Schema.String },
  },
  message: {
    AccountsSeen: {
      active: Schema.NullOr(Schema.String).annotate({
        examples: ['ada', 'grace', null],
      }),
      signedIn: Schema.Array(Schema.String).annotate({
        examples: [['ada', 'grace'], ['grace'], []],
      }),
    },
  },
});
