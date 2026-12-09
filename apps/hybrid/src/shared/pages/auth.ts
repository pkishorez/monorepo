import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { whoamiUrl } from '../../apis/api/index.ts';
import { about } from './metadata/index.ts';

/*
 * The Auth page: who is signed in, through the Auth Worker's cookie on
 * the shared domain, and the same cookie seen from another origin. Signing
 * in goes through the Account Switcher, whose sign-in leaves for the Login
 * Screen in a browser and opens the system's sign-in sheet inside the
 * Android or iOS app (auth-toolkit's `sheet`), so Google never runs in the
 * app's web view. Below, the API Worker's `/whoami` in an iframe, on its
 * own origin: it reads the same cookie, so it is signed in as this page
 * is, with nothing passed to it.
 */

const Person = Schema.Struct({ name: Schema.String, email: Schema.String });

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

const signIn = Command.make('signIn', {
  run: () =>
    CurrentAccount.use((account) => account.signIn).pipe(
      Effect.as({ _tag: 'Settled' as const }),
    ),
});

const signOut = Command.make('signOut', {
  run: () =>
    CurrentAccount.use((account) => account.signOut).pipe(
      Effect.as({ _tag: 'Settled' as const }),
    ),
});

export const Auth = Page.define({
  path: '/auth',
  requires: [CurrentAccount],
  metadata: about(
    '/auth',
    'Auth',
    'Sign in once and every page on the domain is signed in, in a browser, the PWA and the native apps alike.',
  ),
  model: {
    checking: Schema.Boolean,
    person: Schema.NullOr(Person),
    whoami: Schema.NullOr(Schema.String),
  },
  message: {
    SignInPressed: asked({}, 'Sign in with Google, adding an Account'),
    SignOutPressed: asked({}, 'Sign the active Account out'),
    Opened: { whoami: Schema.String },
    AccountShown: { checking: Schema.Boolean, person: Schema.NullOr(Person) },
    Settled: {},
  },
});

export const AuthLive = Auth.build({
  init: () => ({
    model: { checking: true, person: null, whoami: null },
  }),
  workers: {
    account: {
      run: (self) =>
        self.send({ _tag: 'Opened', whoami: whoamiUrl() }).pipe(
          Effect.andThen(
            CurrentAccount.use(({ state }) =>
              Stream.runForEach(state, ({ account }) =>
                self.send({
                  _tag: 'AccountShown',
                  checking: account._tag === 'Checking',
                  person:
                    account._tag === 'SignedIn'
                      ? {
                          name: account.active.name,
                          email: account.active.email,
                        }
                      : null,
                }),
              ),
            ),
          ),
        ),
    },
  },
  on: {
    SignInPressed: () => ({ command: signIn() }),
    SignOutPressed: () => ({ command: signOut() }),
    Opened: ({ whoami }) => ({ model: { whoami } }),
    AccountShown: ({ checking, person }) => ({ model: { checking, person } }),
    Settled: () => ({}),
  },
});
