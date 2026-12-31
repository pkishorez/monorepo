import { ReopenWhen } from '@kestack/rpc-toolkit/rpc';
import { Effect, Layer, Stream } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { expectUser } from '../../guard/index.js';
import {
  Accounts,
  type AccountsLayer,
  type AccountsState,
  acting,
  makeAccounts,
  type SignInSheet,
  signing,
  watchTabs,
} from '../accounts/index.js';
import {
  browserAccountsMigrations,
  browserAccountsTable,
  type CacheStorage,
  makeCache,
  rememberedAccounts,
} from './cache.js';
import { makeCookieSource } from './cookie-source.js';

export {
  browserAccountsMigrations,
  browserAccountsTable,
  type CacheStorage,
  type SignInSheet,
  makeCache,
  rememberedAccounts,
};

export interface BrowserOptions {
  /** The Auth Worker's own URL. */
  readonly url: string;
  /**
   * Remembers the Accounts last signed in (never tokens), so `state` starts
   * `Checking { last }` and the app can open at once.
   *
   * A signed-out answer keeps them, unless it is to that first check or
   * follows a sign-out asked here. Not kept unless given.
   */
  readonly cache?: CacheStorage;
  /** Where a sign-in that names no `returnTo` comes back to, as an absolute
   * URL: the page it left from unless given. */
  readonly returnTo?: string;
  /**
   * How many Accounts the Auth Worker holds for one browser: its
   * `maxAccounts`, 5 unless given.
   *
   * A sign-in with a `provider` past it is refused here, AccountLimitReached,
   * as the Login Screen refuses one.
   */
  readonly maxAccounts?: number;
  /**
   * The system's sign-in sheet, for a native app's web view.
   *
   * While it is `available`, every sign-in goes through it and completes in
   * place.
   */
  readonly sheet?: SignInSheet;
}

const checkOptions = ({ url }: BrowserOptions) => {
  if (typeof url !== 'string' || url.trim() === '') {
    throw new Error("browser: give the Auth Worker's `url`.");
  }
};

const accountChanges = (state: Stream.Stream<AccountsState>) =>
  state.pipe(
    Stream.filter(({ _tag }) => _tag !== 'Checking'),
    Stream.map((known) => (known._tag === 'SignedIn' ? known.active.id : null)),
    Stream.changes,
    Stream.drop(1),
  );

/**
 * `Accounts` for a Browser, and the signing of every guarded call: provide
 * this one Layer to the app.
 *
 * Calls carry the Auth Worker's cookie, which page code never reads, so the
 * transport needs no options. `signIn()` leaves for the Login Screen, and
 * with `provider` for Google at once; a `sheet` completes in place. A
 * WebSocket keeps the cookie it opened with, so a change of Account opens a
 * new one.
 */
export const browser = (options: BrowserOptions): AccountsLayer => {
  checkOptions(options);
  const { url, cache, returnTo, maxAccounts, sheet } = options;
  return Layer.unwrap(
    Effect.gen(function* () {
      const remembered = cache
        ? yield* makeCache.pipe(Effect.provide(cache))
        : { last: Effect.succeed(null), keep: () => Effect.void };
      const source = yield* makeCookieSource(url, {
        returnTo,
        maxAccounts,
        sheet,
      });
      const made = yield* makeAccounts({
        source,
        last: yield* remembered.last,
        checkOnStart: true,
        keep: remembered.keep,
        connect: watchTabs(`@kestack/auth-toolkit/accounts ${url}`),
      });

      const signature = made.accounts.current.pipe(
        Effect.flatMap((state) => acting(state, made.settle)),
        Effect.map(({ id }) => expectUser(id)),
      );
      return Layer.mergeAll(
        Layer.succeed(Accounts, made.accounts),
        Layer.succeed(ReopenWhen, accountChanges(made.accounts.state)),
        signing({
          signature,
          refused: 'AccountChanged',
          recheck: made.accounts.check,
          cookie: true,
        }),
      );
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
};
