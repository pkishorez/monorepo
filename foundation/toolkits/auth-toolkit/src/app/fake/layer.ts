import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { bearer } from '../guard/index.js';
import {
  AccountLimitReached,
  Accounts,
  type AccountsError,
  type AccountsLayer,
  type AccountsState,
  acting,
  AuthWorkerRejected,
  AuthWorkerUnavailable,
  DeviceSignIn,
  deviceSignInOf,
  makeAccounts,
  sameSignIn,
  signing,
  type Snapshot,
  type Source,
} from '../client/accounts/index.js';
import { type CacheStorage, makeCache } from '../client/browser/index.js';
import { warn } from './mark.js';
import type { SignInState } from './sign-in.js';
import { fakeToken } from './token.js';

export const FAKE_AUTH_WORKER = 'https://auth.sign-in.fake';

const MAX_ACCOUNTS = 5;

const snapshotOf = ({ active, accounts }: SignInState): Snapshot => ({
  active,
  accounts: accounts.map(({ id, email, name }) => ({
    id,
    email,
    name,
    image: null,
  })),
});

export const accountsOver = (
  state: SubscriptionRef.SubscriptionRef<SignInState>,
  { cache }: { readonly cache?: CacheStorage | undefined },
): Layer.Layer<Layer.Success<AccountsLayer> | DeviceSignIn> =>
  Layer.unwrap(
    Effect.gen(function* () {
      yield* warn;
      const read = Effect.flatMap(SubscriptionRef.get(state), (now) =>
        now.isAway
          ? Effect.fail(
              new AuthWorkerUnavailable({
                url: FAKE_AUTH_WORKER,
                kind: 'unreachable',
              }),
            )
          : Effect.succeed(snapshotOf(now)),
      );
      const changed = (change: (now: SignInState) => SignInState) =>
        Effect.andThen(SubscriptionRef.update(state, change), read);

      let latest = 0;
      const answered = (turn: number) =>
        SubscriptionRef.changes(state).pipe(
          Stream.filter(({ asking }) => asking === null || turn !== latest),
          Stream.take(1),
          Stream.runDrain,
        );
      const signIn = (_: unknown, now: AccountsState) =>
        Effect.suspend((): Effect.Effect<Snapshot, AccountsError> => {
          const here = now._tag === 'Checking' ? [] : now.accounts;
          const adding = here.length > 0;
          if (here.length >= MAX_ACCOUNTS)
            return Effect.fail(
              new AccountLimitReached({ limit: MAX_ACCOUNTS }),
            );
          const turn = ++latest;
          return read.pipe(
            Effect.andThen(
              SubscriptionRef.update(state, (s) => ({
                ...s,
                asking: { adding },
              })),
            ),
            Effect.andThen(answered(turn)),
            Effect.andThen(read),
            Effect.onInterrupt(() =>
              SubscriptionRef.update(state, (s) =>
                turn === latest ? { ...s, asking: null } : s,
              ),
            ),
          );
        });

      const source: Source = {
        read,
        signIn,
        switchTo: (userId) =>
          Effect.flatMap(
            SubscriptionRef.get(state),
            ({ accounts }): Effect.Effect<Snapshot, AccountsError> =>
              accounts.some(({ id }) => id === userId)
                ? changed((s) => ({ ...s, active: userId }))
                : Effect.fail(
                    new AuthWorkerRejected({
                      url: FAKE_AUTH_WORKER,
                      status: 400,
                      code: 'account_not_signed_in',
                      reason: 'That account is not signed in on this browser.',
                    }),
                  ),
          ),
        signOut: (userId) =>
          changed((s) => {
            const accounts = s.accounts.filter(({ id }) => id !== userId);
            const stays = accounts.some(({ id }) => id === s.active);
            return {
              ...s,
              accounts,
              active: stays ? s.active : (accounts[0]?.id ?? null),
            };
          }),
        signOutAll: changed((s) => ({ ...s, accounts: [], active: null })),
      };

      const remembered = cache
        ? yield* makeCache.pipe(Effect.provide(cache))
        : { last: Effect.succeed(null), keep: () => Effect.void };
      const made = yield* makeAccounts({
        source,
        last: yield* remembered.last,
        checkOnStart: 'by the maker',
        keep: remembered.keep,
      });

      const signature = made.accounts.current.pipe(
        Effect.flatMap((now) => acting(now, made.settle)),
        Effect.map((user) => bearer(fakeToken.make(user))),
      );
      const held = Effect.gen(function* () {
        const { accounts, active } = yield* SubscriptionRef.get(state);
        const now = yield* made.accounts.current;
        const account = accounts.find(({ id }) => id === active);
        const user = account ?? (now._tag === 'SignedIn' ? now.active : null);
        return (
          user &&
          (yield* deviceSignInOf(user, fakeToken.make(user, account?.signIn)))
        );
      });
      return Layer.mergeAll(
        Layer.succeed(Accounts, {
          ...made.accounts,
          state: Stream.unwrap(
            Effect.as(
              Effect.forkScoped(Effect.ignore(made.settle)),
              made.accounts.state,
            ),
          ),
        }),
        Layer.succeed(DeviceSignIn, {
          current: held,
          changes: Stream.merge(
            SubscriptionRef.changes(state),
            made.accounts.state,
          ).pipe(
            Stream.mapEffect(() => held),
            Stream.changesWith(sameSignIn),
          ),
        }),
        signing({
          signature,
          refused: 'Unauthenticated',
          recheck: made.accounts.check,
        }),
      );
    }),
  );
