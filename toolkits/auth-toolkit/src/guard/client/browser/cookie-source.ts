import { Effect, Schema } from 'effect';
import {
  AccountLimitReached,
  type AccountsError,
  type AccountsState,
  type SignInOptions,
  type SignInSheet,
} from '../accounts/index.js';
import {
  codeFromSheet,
  signedOut,
  type Snapshot,
  SnapshotSchema,
} from '../engine/index.js';
import { authWorkerApi } from '../auth-worker-api/index.js';

const Active = Schema.Struct({ active: Schema.NullOr(Schema.String) });

/** better-auth's answer to a social sign-in: where the provider is. */
const Redirect = Schema.Struct({ url: Schema.String });

/** Where the Login Screen is, coming back to `returnTo`. */
export const loginUrl = (
  url: string,
  returnTo: string,
  addAccount: boolean,
): string => {
  const login = new URL('/login', url);
  login.searchParams.set('return_to', returnTo);
  if (addAccount) login.searchParams.set('add_account', '1');
  return login.toString();
};

interface CookieSourceOptions {
  readonly returnTo?: string | undefined;
  readonly maxAccounts?: number | undefined;
  readonly sheet?: SignInSheet | undefined;
}

/** The Accounts the Auth Worker keeps for this browser's cookie (a Direct
 * Sign-in Check): listed without tokens, each action answered by listing
 * them again. A sign-in with a `provider` asks the Auth Worker where that provider is, as its Login
 * Screen does, and leaves for it, a failure landing on the Login Screen;
 * any other sign-in leaves for the Login Screen. Each comes back to its
 * own `returnTo`, else `returnTo` here, else the page it left from. Signed
 * in already to `maxAccounts`, no provider sign-in is asked: one more
 * would pass the Auth Worker's limit.
 *
 * With a `sheet` that is available, a sign-in of either kind opens it at
 * the Auth Worker's native start instead and stays here: the sheet ends on
 * the app's scheme with a code, which this page redeems with its PKCE
 * verifier for a Sign-in in its own cookie (ADR 0025). */
export const makeCookieSource = (
  url: string,
  { returnTo, maxAccounts = 5, sheet }: CookieSourceOptions = {},
) =>
  Effect.map(authWorkerApi(url, { credentials: 'include' }), (worker) => {
    const read: Effect.Effect<Snapshot, AccountsError> = worker.get(
      '/accounts',
      SnapshotSchema,
    );
    const then = <E>(action: Effect.Effect<unknown, E>) =>
      Effect.andThen(action, read);

    const backTo = (options: SignInOptions) =>
      options.returnTo ?? returnTo ?? window.location.href;

    // The page is leaving: the sign-in never completes here.
    const leave = (to: string) =>
      Effect.sync(() => window.location.assign(to)).pipe(
        Effect.andThen(Effect.never),
      );

    const signedInHere = (state: AccountsState) =>
      state._tag === 'Checking' ? [] : state.accounts;

    const leaveForLogin = (options: SignInOptions, state: AccountsState) =>
      leave(loginUrl(url, backTo(options), signedInHere(state).length > 0));

    // As the Login Screen's own button does, from the app's page: the
    // cookie goes with it, and an Account added is added beside the rest.
    const leaveFor = (
      provider: 'google',
      options: SignInOptions,
      state: AccountsState,
    ) => {
      const here = signedInHere(state);
      const adding = here.length > 0;
      if (here.length >= maxAccounts)
        return Effect.fail(new AccountLimitReached({ limit: maxAccounts }));
      const back = backTo(options);
      return worker
        .post(
          '/sign-in/social',
          {
            provider,
            callbackURL: back,
            errorCallbackURL: loginUrl(url, back, adding),
          },
          Redirect,
        )
        .pipe(Effect.flatMap(({ url: to }) => leave(to)));
    };

    // In the sheet, then back here: nothing leaves the page.
    const signInWith = (
      sheet: SignInSheet,
      options: SignInOptions,
      state: AccountsState,
    ) =>
      Effect.gen(function* () {
        if (signedInHere(state).length >= maxAccounts)
          return yield* new AccountLimitReached({ limit: maxAccounts });
        const { code, verifier } = yield* codeFromSheet(
          url,
          sheet,
          options.provider,
        );
        yield* worker.post('/native/redeem', { code, verifier }, Active);
        return yield* read;
      });

    const signIn = (options: SignInOptions, state: AccountsState) =>
      options.provider
        ? leaveFor(options.provider, options, state)
        : leaveForLogin(options, state);

    return {
      read,
      signIn: (options: SignInOptions, state: AccountsState) =>
        sheet
          ? Effect.flatMap(sheet.available, (available) =>
              available
                ? signInWith(sheet, options, state)
                : signIn(options, state),
            )
          : signIn(options, state),
      switchTo: (userId: string) =>
        then(worker.post('/accounts/switch', { userId }, Active)),
      signOut: (userId: string) =>
        then(worker.post('/accounts/sign-out', { userId }, Active)),
      signOutAll: worker
        .post('/sign-out', {}, Schema.Unknown)
        .pipe(Effect.as(signedOut)),
    };
  });
