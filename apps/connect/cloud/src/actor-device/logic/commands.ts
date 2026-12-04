import { Effect, Schema } from 'effect';
import { Accounts } from '../../services/accounts/contract/index.ts';
import { Command } from '@kestack/kabuki';

const ended =
  (action: 'google' | 'switch') =>
  <E extends { readonly message: string }, R>(
    attempt: Effect.Effect<void, E, R>,
  ) =>
    attempt.pipe(
      Effect.as({ _tag: 'SignInEnded' as const, failed: null }),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'SignInEnded' as const,
          failed: { action, reason: error.message },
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
    ended('google')(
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
    ended('switch')(
      Effect.flatMap(Accounts, (accounts) => accounts.switchTo(id)),
    ),
});

export const signOut = Command.make('signOut', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(Accounts, (accounts) => accounts.signOut(id)).pipe(
      Effect.ignore,
      Effect.as({ _tag: 'SignOutEnded' as const }),
    ),
});
