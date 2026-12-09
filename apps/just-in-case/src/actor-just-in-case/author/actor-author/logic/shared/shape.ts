import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Store } from '@kestack/std-toolkit/replica';
import { Time } from '../../../../../services/time/contract/index.ts';
import { Vault } from '../../../../../services/vault/contract/index.ts';

export const Who = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
});
export type Who = typeof Who.Type;

export const Section = Schema.Literals(['Letters', 'People']);
export type Section = typeof Section.Type;

export const AuthorShape = Actor.define('Author', {
  description:
    'The author’s own place: sign in, then move between their letters and the people who share where they are.',
  requires: [Accounts, Vault, Time, Store, Navigation],
  props: Schema.Struct({ section: Section }),
  state: {
    Checking: {},
    SignedOut: {
      busy: Schema.Boolean,
      failed: Schema.NullOr(Schema.String),
    },
    SignedIn: {
      who: Who,
      handle: Schema.NullOr(Schema.String),
      signingOut: Schema.Boolean,
    },
  },
  message: {
    AccountsChanged: { who: Schema.NullOr(Who), checking: Schema.Boolean },
    SignInChosen: Schema.Struct({}).annotate({
      description:
        'Sign in with Google, leaving for Google’s page and coming back here',
    }),
    SignInEnded: { failed: Schema.NullOr(Schema.String) },
    SignOutChosen: Schema.Struct({}).annotate({
      description:
        'Sign out of this browser; the letters stay in the vault, and still open on their days',
    }),
    SignOutEnded: {},
    HandleFound: { account: Schema.String, handle: Schema.String },
    SectionChosen: Schema.Struct({ section: Section }).annotate({
      description:
        'Go to Letters, the letters they have written, or People, those who share where they are, as the sidebar’s and tab bar’s links do',
    }),
  },
});
