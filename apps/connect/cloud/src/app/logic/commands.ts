import { Effect, Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Command } from '@kestack/kabuki';
import { Copies } from '../../services/copies/contract/index.ts';
import { ChangeInstance, reasonOf } from './shared/index.ts';
import { Network } from '../../services/network/contract/index.ts';

export const retry = Command.make('retry', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(Network, (network) => network.retry),
});

export const forget = Command.make('forget', {
  args: Schema.Struct({ accounts: Schema.Array(Schema.String) }),
  run: ({ accounts }) =>
    Effect.flatMap(Copies, ({ forget: one }) =>
      Effect.forEach(accounts, one, { discard: true }),
    ),
});

const ended =
  (what: string) =>
  <E extends { readonly message: string }, R>(
    action: Effect.Effect<void, E, R>,
  ) =>
    action.pipe(
      Effect.as({ _tag: 'SignInEnded' as const, failed: null }),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'SignInEnded' as const,
          failed: `${what} ${error.message}`,
        }),
      ),
    );

const shownAgain = Effect.callback<void>((resume) => {
  const restored = (event: PageTransitionEvent) => {
    if (event.persisted) resume(Effect.void);
  };
  addEventListener('pageshow', restored);
  return Effect.sync(() => removeEventListener('pageshow', restored));
});

export const signInWithGoogle = Command.make('signInWithGoogle', {
  args: Schema.Struct({}),
  run: () =>
    ended("Couldn't sign in.")(
      Effect.raceFirst(
        Effect.flatMap(Accounts, (accounts) =>
          accounts.signIn({ provider: 'google' }),
        ),
        shownAgain,
      ),
    ),
});

export const switchTo = Command.make('switchTo', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    ended("Couldn't switch to that account.")(
      Effect.flatMap(Accounts, (accounts) => accounts.switchTo(id)),
    ),
});

export const addPlugin = Command.make('addPlugin', {
  args: Schema.Struct({
    account: Schema.String,
    computer: Schema.String,
    plugin: Schema.String,
  }),
  run: ({ account, computer, plugin }) =>
    ChangeInstance({
      account,
      computer,
      change: { _tag: 'Add', plugin, name: 'default', runner: 'process' },
    }).pipe(
      Effect.as({ _tag: 'AddEnded' as const, account, plugin, failed: null }),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'AddEnded' as const,
          account,
          plugin,
          failed: reasonOf(error),
        }),
      ),
    ),
});
