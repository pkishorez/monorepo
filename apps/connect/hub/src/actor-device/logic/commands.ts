import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Store } from '@kestack/std-toolkit/replica';
import { Accounts } from '../../services/accounts/contract/index.ts';
import { Phone } from '../../services/phone/contract/index.ts';
import { AccountGroup, Listing, RootGroup } from './shared/index.ts';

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

const forgotten = <E, R>(drop: Effect.Effect<void, E, R>) =>
  drop.pipe(
    Effect.catch((error) =>
      Effect.logWarning(
        'Could not delete what was kept for the accounts signed out here',
        error,
      ),
    ),
  );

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
      Effect.andThen(forgotten(AccountGroup.effect.clear({ account: id }))),
      Effect.as({ _tag: 'SignOutEnded' as const }),
    ),
});

export const signOutAll = Command.make('signOutAll', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(Accounts, (accounts) => accounts.signOutAll).pipe(
      Effect.ignore,
      Effect.andThen(forgotten(RootGroup.effect.clear())),
      Effect.as({ _tag: 'SignOutEnded' as const }),
    ),
});

export const pruned = (keep: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const store = yield* Store;
    const gone = yield* store
      .prune([[Listing, keep]])
      .pipe(
        Effect.catch((error) =>
          Effect.as(
            Effect.logWarning(
              'Could not delete the listings of the accounts signed out here',
              error,
            ),
            null,
          ),
        ),
      );
    if (gone === null || gone.length > 0)
      yield* forgotten(AccountGroup.effect.keep(keep));
    yield* Effect.flatMap(Phone, (phone) => phone.keepAccounts(keep));
  });

export const pruneAccounts = Command.make('pruneAccounts', {
  args: Schema.Struct({ keep: Schema.Array(Schema.String) }),
  run: ({ keep }) => pruned(keep),
});
