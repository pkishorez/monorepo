import { Effect, Layer, Redacted, Stream, SubscriptionRef } from 'effect';
import {
  bearer,
  bearerToken,
  type Principal,
  type Signing,
  Unauthenticated,
} from '../guard/index.js';
import {
  type AccountsLayer,
  DeviceSignIn,
  signing,
} from '../client/accounts/index.js';
import { guardOf } from '../server/callers/index.js';
import type {
  Callers,
  Guard as GuardService,
  Resolve,
} from '../server/contract/index.js';
import { accountsOver, FAKE_AUTH_WORKER } from './layer.js';
import { warn } from './mark.js';
import { fakePrincipal } from './principal.js';
import { cancel, signIn, signInAs, type SignInState } from './sign-in.js';
import { fakeToken } from './token.js';

/** Who to sign in as: an email at `kestack.test`, and optionally a name. */
export interface FakeChoice {
  readonly email: string;
  readonly name?: string;
}

/**
 * `Accounts` and the signing of every guarded call, over a Sign-in fake of its
 * own whose every sign-in `choose` answers (null for nobody): for tests, and
 * anywhere no person answers its controls.
 *
 * Only an email at `kestack.test` signs in; any other is refused, and the
 * sign-in ends with nobody.
 */
export const fakeAccounts = ({
  choose,
}: {
  /** Answers who signs in; null when nobody does. */
  readonly choose: Effect.Effect<FakeChoice | null>;
}): AccountsLayer =>
  Layer.unwrap(
    Effect.gen(function* () {
      const state = yield* SubscriptionRef.make(signIn().initial);
      let answered: SignInState['asking'] = null;
      const answer = (choice: FakeChoice | null) =>
        choice === null
          ? cancel(state)
          : signInAs(state, {
              email: choice.email,
              name: choice.name ?? '',
            }).pipe(Effect.catch(() => cancel(state)));
      yield* Effect.forkScoped(
        Stream.runForEach(SubscriptionRef.changes(state), () =>
          Effect.gen(function* () {
            const { asking } = yield* SubscriptionRef.get(state);
            if (asking === null || asking === answered) return;
            answered = asking;
            yield* Effect.ignore(Effect.flatMap(choose, answer));
          }),
        ),
      );
      return accountsOver(state, {});
    }),
  );

const readFakeToken: Resolve = (request) => {
  const token = bearerToken(request.headers);
  const principal = token === null ? null : fakePrincipal(token);
  return Effect.succeed(
    principal === null ? null : { principal, refreshedCookies: [] },
  );
};

/** What `fakeGuard` is given: a real Guard's `callers`, and whoever should be calling. */
export interface FakeGuardOptions {
  /** As `Guard.make`'s. */
  readonly callers: Callers;
  /** Behind every call whatever it carries, null for nobody: for a handler's test. */
  readonly as?: Principal | null | undefined;
  readonly name?: string | undefined;
  readonly address?: string | undefined;
}

const NOWHERE = 'https://api.sign-in.fake';

/**
 * A Guard with nobody behind it: every `serve` takes it, and it keeps the same
 * rules as `Guard.make`'s, asking no one.
 *
 * It reads the fake token each call is signed with, or puts `as` behind every
 * call. Anyone may be any fake User, so it must never guard real data.
 */
export const fakeGuard = ({
  callers,
  as,
  name = 'Fake',
  address = NOWHERE,
}: FakeGuardOptions): GuardService => {
  Effect.runFork(warn);
  return guardOf(
    {
      name,
      address,
      authWorker: FAKE_AUTH_WORKER,
      callers,
      resolve:
        as === undefined
          ? readFakeToken
          : () =>
              Effect.succeed(
                as === null ? null : { principal: as, refreshedCookies: [] },
              ),
    },
    { websitesSendTokens: callers.websites !== 'none' },
  );
};

/**
 * The Guard's client half for a device signed in on a Sign-in of its own
 * (`fakeSignIn`), as `ke-connect` holds one: every call signed with its User's
 * fake token; for nobody, never sent, failing Unauthenticated, as a device
 * signed out.
 *
 * A client built with it calls as that device whatever other `Signing` is
 * around, such as a browser tab's Accounts in the same page.
 */
export const fakeSigning = (signIn: Principal | null): Layer.Layer<Signing> =>
  signing({
    signature:
      signIn === null
        ? Effect.fail(new Unauthenticated({ reason: 'Not signed in' }))
        : Effect.succeed(bearer(fakeToken.make(signIn.user))),
    refused: 'Unauthenticated',
    recheck: Effect.void,
  });

/**
 * The Guard's client half for a device on the Sign-in fake: every call signed
 * with its `DeviceSignIn`'s token, as `device` signs, and never sent while it
 * is signed out.
 *
 * A program on a device, such as a Launcher, runs in the same page as a
 * browser tab's Accounts with it: each signs as its own.
 */
export const fakeDeviceSigning: Layer.Layer<Signing, never, DeviceSignIn> =
  Layer.unwrap(
    Effect.map(DeviceSignIn, ({ current }) =>
      signing({
        signature: Effect.flatMap(current, (held) =>
          held === null
            ? Effect.fail(new Unauthenticated({ reason: 'Not signed in' }))
            : Effect.succeed(bearer(Redacted.value(held.token))),
        ),
        refused: 'Unauthenticated',
        recheck: Effect.void,
      }),
    ),
  );
