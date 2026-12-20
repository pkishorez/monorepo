import { Effect, Schema, Stream } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { CurrentAccount } from '@kestack/web-platform/ui/blocks/account-switcher';
import { Api, Person } from '../api/index.ts';

const Seen = Schema.TaggedUnion({
  Asking: {},
  Seen: { person: Schema.NullOr(Person) },
  Failed: { why: Schema.String },
});

export type SeenShown = typeof Seen.Type;

const ask = Command.make('ask', {
  run: () =>
    Effect.flatMap(Api, (api) => api.me).pipe(
      Effect.map((person) => ({
        _tag: 'ApiAnswered' as const,
        seen: { _tag: 'Seen' as const, person },
      })),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'ApiAnswered' as const,
          seen: { _tag: 'Failed' as const, why: error.message },
        }),
      ),
    ),
});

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
  requires: [CurrentAccount, Api],
  model: {
    checking: Schema.Boolean,
    person: Schema.NullOr(Person),
    seen: Seen,
  },
  message: {
    SignInPressed: asked({}, 'Sign in with Google, adding an Account'),
    SignOutPressed: asked({}, 'Sign the active Account out'),
    AccountShown: { checking: Schema.Boolean, person: Schema.NullOr(Person) },
    AskPressed: asked({}, 'Ask the API again who is calling'),
    ApiAnswered: { seen: Seen },
    Settled: {},
  },
});

export const AuthLive = Auth.build({
  init: () => ({
    model: { checking: true, person: null, seen: { _tag: 'Asking' } },
  }),
  workers: {
    account: {
      run: (self) =>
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
    },
  },
  on: {
    SignInPressed: () => ({ command: signIn() }),
    SignOutPressed: () => ({ command: signOut() }),
    AccountShown: ({ checking, person }) =>
      checking
        ? { model: { checking, person } }
        : {
            model: { checking, person, seen: { _tag: 'Asking' } },
            command: ask(),
          },
    AskPressed: () => ({ model: { seen: { _tag: 'Asking' } }, command: ask() }),
    ApiAnswered: ({ seen }) => ({ model: { seen } }),
    Settled: () => ({}),
  },
});
