import { Context, Data, type Effect, type Layer, type Stream } from 'effect';
import type { Signing } from '../../authz/middleware/index.js';
import type { AccountsError } from './errors.js';

export {
  AccountLimitReached,
  AuthWorkerRejected,
  AuthWorkerUnavailable,
  DeviceLoginFailed,
  SignInCancelled,
  type AccountsError,
} from './errors.js';

/** A User signed in on this client. Never carries a token. */
export interface Account {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly image: string | null;
}

/** Who is signed in on this client.
 *
 * - `Checking`: not confirmed yet; `last` is the Active Account last seen
 *   here, when the client remembers one.
 * - `SignedIn`: the Active Account and every Account, in sign-in order.
 *   `switchingTo` is the Account an Account Switch under way makes active:
 *   `active` stays the Active Account, and every call acts as it, until the
 *   switch is confirmed.
 * - `SignedOut`: no Active Account. `accounts` are those still signed in
 *   here, in sign-in order, none of them active: an Active Account whose
 *   Sign-in ended leaves the others as they were, for the User to pick. */
export type AccountsState = Data.TaggedEnum<{
  Checking: { readonly last?: Account };
  SignedIn: {
    readonly active: Account;
    readonly accounts: ReadonlyArray<Account>;
    readonly switchingTo?: Account;
  };
  SignedOut: { readonly accounts: ReadonlyArray<Account> };
}>;

export const AccountsState = /*#__PURE__*/ Data.taggedEnum<AccountsState>();

/** The system's sign-in sheet (ASWebAuthenticationSession, Custom Tabs),
 * for a native app whose web view Google refuses to sign in. The app adapts
 * its native plugin to this; the toolkit needs no native code. */
export interface SignInSheet {
  /** The scheme the app is opened with when sign-in ends, such as
   * `app.example.notes`; the Auth Worker must list it in `nativeSchemes`. */
  readonly scheme: string;
  /** Whether a sheet can be opened here: false in a plain browser, where
   * sign-in goes on as it would without one. */
  readonly available: Effect.Effect<boolean>;
  /** Opens `url` in the sheet and succeeds with the URL it ended on, which
   * starts with `<scheme>://`. Fails `'Cancelled'` when the person closes
   * it, `'Failed'` for anything else. */
  readonly open: (
    url: string,
    scheme: string,
  ) => Effect.Effect<string, 'Cancelled' | 'Failed'>;
}

/** How to sign one more Account in. A Browser uses `provider` and
 * `returnTo` (a sign-in sheet needs no `returnTo`); a Device uses `account`
 * and `open` for a Device Login, and `provider` with a sign-in sheet. Each
 * ignores the rest. */
export interface SignInOptions {
  /** Browser, or a Device with a sign-in sheet: signs in with this identity
   * provider at once, from the app's own screen, without the Login Screen:
   * the page leaves for it, and it comes back to `returnTo`. A sign-in it
   * fails lands on the Login Screen, saying why. Under the Sign-in fake, the
   * same as without it. */
  readonly provider?: 'google';
  /** Browser: where the sign-in comes back to; unless given, the
   * `browser` Layer's own `returnTo`, else the current page. */
  readonly returnTo?: string;
  /** Device: the email the Device Screen should approve as. */
  readonly account?: string;
  /** Device: `'prompt'` prints the link and code and opens the browser when
   * `o` is pressed; `'auto'` opens it at once. Without a terminal, both only
   * print. */
  readonly open?: 'prompt' | 'auto';
}

/** The Accounts signed in on this client, and signing them in and out. The
 * same for a Browser (`client/browser`) and a Device (`client/device`), so
 * app code is the same for both. */
export class Accounts
  extends /*#__PURE__*/ Context.Service<
    Accounts,
    {
      /** Every state from the current one on. */
      readonly state: Stream.Stream<AccountsState>;
      /** The current state. */
      readonly current: Effect.Effect<AccountsState>;
      /** Asks again who is signed in, and answers the new state. */
      readonly check: Effect.Effect<AccountsState, AccountsError>;
      /** Signs one more Account in and makes it active. A Browser leaves the
       * page for the Login Screen, or for the identity provider at once
       * (`provider`), so it never completes, unless it has a sign-in sheet
       * (a native app's), where it completes in place once the person
       * signs in there, or fails `SignInCancelled` when they close it; a
       * Device completes once its Device Login is approved, or, with a
       * sign-in sheet, once the person signs in there. */
      readonly signIn: (
        options?: SignInOptions,
      ) => Effect.Effect<void, AccountsError>;
      /** Makes another signed-in Account the Active Account. While it is
       * under way the state is `SignedIn` with `switchingTo`; once confirmed,
       * `SignedIn` with the new Active Account. A switch that fails leaves
       * the state as it was, without `switchingTo`, and fails. */
      readonly switchTo: (userId: string) => Effect.Effect<void, AccountsError>;
      /** Signs one Account out, the active one unless given. Signing out the
       * Active Account makes the next one active, if any. */
      readonly signOut: (userId?: string) => Effect.Effect<void, AccountsError>;
      /** Signs every Account out. */
      readonly signOutAll: Effect.Effect<void, AccountsError>;
    }
  >()('@kestack/auth-toolkit/Accounts') {}

/** What a client provides its app: `Accounts`, and the signing of every
 * guarded RPC and HttpApi call. `browser()`, `device()` and `fakeAccounts()`
 * each give one. */
export type AccountsLayer = Layer.Layer<Accounts | Signing>;
