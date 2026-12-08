import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Accounts } from '@kestack/auth-toolkit/client';

export const signIn = Command.make('signIn', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(Accounts, (accounts) =>
      accounts.signIn({ provider: 'google' }),
    ).pipe(
      Effect.as({ _tag: 'SignInEnded' as const, failed: null }),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'SignInEnded' as const,
          failed: error.message,
        }),
      ),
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
