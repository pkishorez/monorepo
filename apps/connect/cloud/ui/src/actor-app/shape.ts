import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Actor } from '@kestack/kabuki';

const Name = Schema.String.annotate({ examples: ['Ada', 'Grace'] });

const Why = Schema.String.annotate({
  examples: ['The sign-in page could not be reached'],
});

export const AppShape = Actor.define('App', {
  description:
    'Connect: signs the User in, then shows their Apps and their Computers',
  requires: [Accounts],
  state: {
    Checking: {},
    SignedOut: { why: Schema.NullOr(Why) },
    SigningIn: {},
    SignedIn: { name: Name },
  },
  message: {
    SignedInSeen: { name: Name },
    SignedOutSeen: {},
    SignInAsked: Schema.Struct({}).annotate({
      title: 'Continue with Google',
      description: 'Leaves for the sign-in page, and comes back signed in.',
    }),
    SignInEnded: { why: Schema.NullOr(Why) },
  },
});
