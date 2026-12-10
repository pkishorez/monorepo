import { Schema } from 'effect';
import { Accounts } from '../../../services/accounts/contract/index.ts';
import { Databases } from '../../../services/databases/contract/index.ts';
import { Page, Router } from '@kestack/kabuki/routing';
import { Network } from '../../../services/network/contract/index.ts';
import { Pages } from '../../../services/pages/contract/index.ts';

export const Who = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  image: Schema.NullOr(Schema.String),
});
export type Who = typeof Who.Type;

export const Failure = Schema.Struct({
  action: Schema.Literals(['google', 'switch']),
  reason: Schema.String,
});
export type Failure = typeof Failure.Type;

export const DeviceShape = Page.define({
  render: 'client',
  metadata: { title: 'Connect' },
  requires: [Accounts, Network, Databases, Pages],
  data: {
    online: { schema: Schema.Boolean, initial: true },
  },
  state: {
    Checking: {},
    SigningIn: {
      accounts: Schema.Array(Who),
      busy: Schema.NullOr(Schema.String),
      failed: Schema.NullOr(Failure),
    },
    SignedIn: {
      active: Who,
      verified: Schema.Boolean,
      others: Schema.Array(Who),
      busy: Schema.NullOr(Schema.String),
      failed: Schema.NullOr(Failure),
    },
  },
  message: {
    AccountsChanged: {
      active: Schema.NullOr(Who),
      verified: Schema.Boolean,
      others: Schema.NullOr(Schema.Array(Who)),
    },
    GoogleChosen: Schema.Struct({}).annotate({
      description:
        "Sign in with Google, or add another Account while signed in, leaving for Google's own page and coming back to the same URL",
    }),
    AccountChosen: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Make another Account signed in on this browser the active one, by its id from state.accounts or state.others',
    }),
    SignOutChosen: Schema.Struct({}).annotate({
      description:
        'Sign the active Account out of this browser; any other Account signed in here stays',
    }),
    SignOutAllChosen: Schema.Struct({}).annotate({
      description: 'Sign every Account signed in here out of this browser',
    }),
    SignInEnded: { failed: Schema.NullOr(Failure) },
    SignOutEnded: {},
  },
});

export const router = Router.define(DeviceShape, {
  notFound: { title: 'Not found · Connect', robots: 'noindex' },
});
