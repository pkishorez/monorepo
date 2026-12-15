import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { AccountGroup, RootGroup } from '../../../replica/index.ts';
import { Accounts } from '../../../services/accounts/contract/index.ts';
import { Agents } from '../../../services/agents/contract/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Databases } from '../../../services/databases/contract/index.ts';
import { Phone } from '../../../services/phone/contract/index.ts';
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

export const DeviceShape = Actor.define('Device', {
  requires: [
    Accounts,
    Network,
    Databases,
    Pages,
    Cloud,
    Phone,
    Agents,
    ...Replica.requires(RootGroup, AccountGroup),
  ],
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
