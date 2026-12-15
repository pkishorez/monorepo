import { Effect, Schema, Stream } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { CurrentAccount } from '@kestack/web-platform/ui/blocks/account-switcher';
import { whoamiUrl } from '../api/index.ts';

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

export const Auth = Actor.define('Auth', {
  requires: [CurrentAccount],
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
