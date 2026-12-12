import { Effect } from 'effect';
import { Unauthenticated } from '../../guard/index.js';
import type { Account, AccountsState } from './accounts.js';

const notSignedIn = new Unauthenticated({ reason: 'Not signed in' });

export const acting = (
  state: AccountsState,
  settle: Effect.Effect<AccountsState, { readonly message: string }>,
): Effect.Effect<Account, Unauthenticated> => {
  if (state._tag === 'SignedIn') return Effect.succeed(state.active);
  if (state._tag === 'SignedOut') return Effect.fail(notSignedIn);
  if (state.last) return Effect.succeed(state.last);
  return settle.pipe(
    Effect.mapError(({ message }) => new Unauthenticated({ reason: message })),
    Effect.flatMap((settled) =>
      settled._tag === 'SignedIn'
        ? Effect.succeed(settled.active)
        : Effect.fail(notSignedIn),
    ),
  );
};
