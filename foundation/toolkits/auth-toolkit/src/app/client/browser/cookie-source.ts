import { Effect, Schema } from 'effect';
import {
  AccountLimitReached,
  type AccountsError,
  type AccountsState,
  authWorkerApi,
  codeFromSheet,
  SignInCancelled,
  signedOut,
  type SignInOptions,
  type SignInSheet,
  type Snapshot,
  SnapshotSchema,
} from '../accounts/index.js';

const Active = Schema.Struct({ active: Schema.NullOr(Schema.String) });

const Redirect = Schema.Struct({ url: Schema.String });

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

    const leave = (to: string) =>
      Effect.callback<never, SignInCancelled>((resume) => {
        const cameBack = ({ persisted }: PageTransitionEvent) => {
          if (persisted) resume(Effect.fail(new SignInCancelled()));
        };
        window.addEventListener('pageshow', cameBack);
        window.location.assign(to);
        return Effect.sync(() =>
          window.removeEventListener('pageshow', cameBack),
        );
      });

    const signedInHere = (state: AccountsState) =>
      state._tag === 'Checking' ? [] : state.accounts;

    const leaveForLogin = (options: SignInOptions, state: AccountsState) =>
      leave(loginUrl(url, backTo(options), signedInHere(state).length > 0));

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
