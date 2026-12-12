import { Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { expectUser } from '../../authz/middleware/index.js';
import { Accounts, type AccountsLayer } from '../accounts/index.js';
import { acting, makeAccounts, signing, watchTabs } from '../engine/index.js';
import {
  browserAccountsTable,
  type CacheStorage,
  makeCache,
  rememberedAccounts,
} from './cache.js';
import { makeCookieSource } from './cookie-source.js';

export {
  browserAccountsTable,
  type CacheStorage,
  makeCache,
  rememberedAccounts,
};

/** The system's sign-in sheet (ASWebAuthenticationSession, Custom Tabs),
 * for a native app whose web view Google refuses to sign in. The app adapts
 * its native plugin to this; the toolkit needs no native code. */
export interface SignInSheet {
  /** The scheme the app is opened with when sign-in ends, such as
   * `app.example.notes`; the Auth Worker must list it in `nativeSchemes`. */
  readonly scheme: string;
  /** Whether a sheet can be opened here: false in a plain browser, where
   * sign-in leaves the page as before. */
  readonly available: Effect.Effect<boolean>;
  /** Opens `url` in the sheet and succeeds with the URL it ended on, which
   * starts with `<scheme>://`. Fails `'Cancelled'` when the person closes
   * it, `'Failed'` for anything else. */
  readonly open: (
    url: string,
    scheme: string,
  ) => Effect.Effect<string, 'Cancelled' | 'Failed'>;
}

export interface BrowserOptions {
  /** The Auth Worker's own URL. */
  readonly url: string;
  /** Remembers the Accounts last signed in (never tokens), so `state`
   * starts `Checking { last }` and the app can open at once. A signed-out
   * answer keeps them, unless it is to that first check or follows a
   * sign-out asked here. Not kept unless given. */
  readonly cache?: CacheStorage;
  /** Where a sign-in that names no `returnTo` comes back to, as an absolute
   * URL: the page it left from unless given. */
  readonly returnTo?: string;
  /** How many Accounts the Auth Worker holds for one browser: its
   * `maxAccounts`, 5 unless given. A sign-in with a `provider` past it is
   * refused here, AccountLimitReached, as the Login Screen refuses one. */
  readonly maxAccounts?: number;
  /** The system's sign-in sheet, for a native app's web view. While it is
   * `available`, every sign-in goes through it and completes in place. */
  readonly sheet?: SignInSheet;
}

/** Throws unless `options` name the Auth Worker's `url`. */
const checkOptions = ({ url }: BrowserOptions) => {
  if (typeof url !== 'string' || url.trim() === '') {
    throw new Error("browser: give the Auth Worker's `url`.");
  }
};

/**
 * `Accounts` for a Browser, and the signing of every guarded call: provide
 * this one Layer to the app.
 *
 * The credential is the Auth Worker's cookie, which page code never reads:
 * each guarded RPC or HttpApi call goes with the cookie (`credentials:
 * 'include'`, set here; the transport needs nothing) and carries
 * `expect-user` with the Active Account. A call refused with Account
 * Changed checks again before its failure reaches the caller, over RPC (any
 * rpc-toolkit Transport) and HttpApi alike. Checks on start and when the tab
 * becomes visible, and tells other tabs of every change.
 *
 * `signIn()` leaves for the Login Screen; `signIn({ provider: 'google' })`
 * leaves for Google at once, from the app's own screen, as the Login
 * Screen's button does. With a `sheet` that is available, both open it
 * instead and complete in place (ADR 0025).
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
