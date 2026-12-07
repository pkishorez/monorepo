import {
  Cause,
  Context,
  Deferred,
  Effect,
  Layer,
  Option,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { Scope } from 'effect';
import {
  AccountsState,
  AuthWorkerUnavailable,
  Accounts as SignedInAccounts,
} from '@kestack/auth-toolkit/client';
import { makeCache } from '@kestack/auth-toolkit/client/browser';
import type { CacheStorage } from '@kestack/auth-toolkit/client/browser';
import { fakeSignIn, signIn } from '@kestack/auth-toolkit/fake';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { Accounts } from '../contract/index.ts';
import {
  lastSignedIn,
  remembered,
  signInFake,
  type SignInState,
} from './remembered.ts';

type Ref<A> = SubscriptionRef.SubscriptionRef<A>;
type Client = Context.Service.Shape<typeof Accounts>;

const AccountsFakeState = Schema.Struct({
  signedIn: signInFake.state,
  authWorker: Schema.Literals(['answering', 'slow', 'unreachable']),
});
type AccountsFakeState = typeof AccountsFakeState.Type;

interface Tab {
  readonly signedIn: Ref<SignInState>;
  readonly keep: (now: SignInState) => Effect.Effect<void>;
  readonly told: Effect.Effect<void>;
  readonly shown: Effect.Effect<void>;
}

const tabs = new WeakMap<Ref<AccountsFakeState>, Tab>();

const inTab = (
  state: Ref<AccountsFakeState>,
  act: (tab: Tab) => Effect.Effect<void, string>,
) => {
  const tab = tabs.get(state);
  return tab ? act(tab) : Effect.fail('Connect has not opened on this world.');
};

const onSignedIn = (control: (typeof signInFake.controls)[string]) =>
  Fake.control(AccountsFakeState, control.payload, (payload, state) =>
    inTab(state, ({ signedIn }) => control.run(payload, signedIn)),
  );

const userOf = (email: string) => fakeSignIn(email.trim(), '')?.user ?? null;

const notHere = (email: string) =>
  `Only an email at kestack.test signs in here, not ${email.trim()}.`;

const signedInElsewhere = (
  signedIn: Ref<SignInState>,
  { email, name }: { readonly email: string; readonly name: string },
) =>
  SubscriptionRef.updateEffect(signedIn, (now) => {
    const user = userOf(email);
    if (user === null) return Effect.fail(notHere(email));
    const added = {
      id: user.id,
      email: user.email,
      name: name.trim() || user.name,
    };
    return Effect.succeed({
      ...now,
      accounts: [...now.accounts.filter(({ id }) => id !== added.id), added],
      active: added.id,
    });
  });

const ended = (signedIn: Ref<SignInState>, email: string) =>
  SubscriptionRef.updateEffect(signedIn, (now) => {
    const id = userOf(email)?.id;
    if (!now.accounts.some((account) => account.id === id))
      return Effect.fail(`${email.trim()} is not signed in on this browser.`);
    return Effect.succeed({
      ...now,
      accounts: now.accounts.filter((account) => account.id !== id),
      active: now.active === id ? null : now.active,
    });
  });

const unreachable = new AuthWorkerUnavailable({
  url: 'https://auth.sign-in.fake',
  kind: 'unreachable',
});

const authWorkerOf = (state: Ref<AccountsFakeState>) =>
  SubscriptionRef.changes(state).pipe(
    Stream.map(({ authWorker }) => authWorker),
  );

const answered = (state: Ref<AccountsFakeState>) =>
  authWorkerOf(state).pipe(
    Stream.filter((authWorker) => authWorker !== 'slow'),
    Stream.runHead,
    Effect.flatMap((first) =>
      Option.contains(first, 'unreachable')
        ? Effect.fail(unreachable)
        : Effect.void,
    ),
  );

const answering = (state: Ref<AccountsFakeState>) =>
  authWorkerOf(state).pipe(
    Stream.filter((authWorker) => authWorker === 'answering'),
    Stream.runHead,
  );

const mirrored = (state: Ref<AccountsFakeState>) =>
  Effect.gen(function* () {
    const signedIn = yield* SubscriptionRef.make(
      (yield* SubscriptionRef.get(state)).signedIn,
    );
    yield* Effect.forkScoped(
      Stream.runForEach(SubscriptionRef.changes(signedIn), (now) =>
        SubscriptionRef.updateSome(state, (was) =>
          was.signedIn === now
            ? Option.none()
            : Option.some({ ...was, signedIn: now }),
        ),
      ),
    );
    return signedIn;
  });

const snapshotOf = ({ active, accounts }: SignInState) => ({
  active,
  accounts: accounts.map((user) => ({ ...user, image: null })),
});

const opened = (
  state: Ref<AccountsFakeState>,
  signedIn: Ref<SignInState>,
  cache: CacheStorage,
  scope: Scope.Scope,
) =>
  Effect.gen(function* () {
    const kept = yield* makeCache.pipe(Effect.provide(cache));
    const client = yield* SubscriptionRef.make(Option.none<Client>());
    const ready = yield* Deferred.make<Client>();
    const build = answering(state).pipe(
      Effect.andThen(
        Layer.buildWithScope(signIn({ cache }).layer(signedIn), scope),
      ),
      Effect.map((context) => Context.get(context, SignedInAccounts)),
      Effect.tap((started) =>
        SubscriptionRef.set(client, Option.some(started)),
      ),
      Effect.flatMap((started) => Deferred.succeed(ready, started)),
      Effect.catchCause((cause) => Deferred.die(ready, Cause.squash(cause))),
    );
    let starting = false;
    const started = Effect.suspend(() => {
      if (!starting) {
        starting = true;
        return Effect.andThen(
          Effect.forkIn(build, scope),
          Deferred.await(ready),
        );
      }
      return Deferred.await(ready);
    });
    const checking = Effect.map(kept.last, (last) => {
      const active = last?.accounts.find(({ id }) => id === last.active);
      return AccountsState.Checking(active ? { last: active } : {});
    });
    const now = SubscriptionRef.get(client);
    const viaAuthWorker = <A, E>(
      call: (started: Client) => Effect.Effect<A, E>,
    ) => Effect.andThen(answered(state), Effect.flatMap(started, call));
    const accounts = Accounts.of({
      state: Stream.unwrap(
        Effect.map(now, (one) =>
          Option.isSome(one)
            ? one.value.state
            : Stream.concat(
                Stream.fromEffect(checking),
                Stream.unwrap(Effect.map(started, (it) => it.state)),
              ),
        ),
      ),
      current: Effect.flatMap(now, (one) =>
        Option.isSome(one) ? one.value.current : checking,
      ),
      check: viaAuthWorker((it) => it.check),
      signIn: (options) => viaAuthWorker((it) => it.signIn(options)),
      switchTo: (id) => viaAuthWorker((it) => it.switchTo(id)),
      signOut: (id) => viaAuthWorker((it) => it.signOut(id)),
      signOutAll: viaAuthWorker((it) => it.signOutAll),
    });
    yield* Effect.acquireRelease(
      Effect.sync(() =>
        tabs.set(state, {
          signedIn,
          keep: (after) => kept.keep(snapshotOf(after)),
          told: Effect.flatMap(now, (one) =>
            Option.isSome(one) ? Effect.ignore(one.value.check) : Effect.void,
          ),
          shown: Effect.asVoid(
            Effect.forkIn(Effect.ignore(accounts.check), scope),
          ),
        }),
      ),
      () => Effect.sync(() => tabs.delete(state)),
    );
    return accounts;
  });

export const accounts = Fake.make({
  name: 'accounts',
  state: AccountsFakeState,
  initial: { signedIn: signInFake.initial, authWorker: 'answering' },
  controls: {
    ...Object.fromEntries(
      Object.entries(signInFake.controls).map(([name, control]) => [
        name,
        onSignedIn(control),
      ]),
    ),
    SignInInAnotherTab: Fake.control(
      AccountsFakeState,
      Schema.Struct({ email: Schema.String, name: Schema.String }).annotate({
        description:
          "Another tab of this browser signs this email at kestack.test in and makes it the Active Account, name blank for the email's first part: the Auth Worker and the Accounts last signed in are one for every tab, and tabs tell each other, so the app sees it at once.",
      }),
      (who, state) =>
        inTab(state, ({ signedIn, keep, told }) =>
          signedInElsewhere(signedIn, who).pipe(
            Effect.andThen(SubscriptionRef.get(signedIn)),
            Effect.flatMap(keep),
            Effect.andThen(told),
          ),
        ),
    ),
    EndSignInOf: Fake.control(
      AccountsFakeState,
      Schema.Struct({ email: Schema.String }).annotate({
        description:
          'Ends the Sign-in of the Account with this email, active or not, as one that expires or is revoked from another device: the others stay signed in. The app sees it at its next check, or when a switch to that Account fails.',
      }),
      ({ email }, state) =>
        inTab(state, ({ signedIn }) => ended(signedIn, email)),
    ),
    ShowTab: Fake.control(
      AccountsFakeState,
      Schema.Struct({}).annotate({
        description:
          'The person comes back to this tab after it was hidden: the app checks who is signed in, as it does whenever its tab is shown again.',
      }),
      (_, state) => inTab(state, ({ shown }) => shown),
    ),
    SetAuthWorker: Fake.control(
      AccountsFakeState,
      Schema.Struct({
        authWorker: Schema.Literals(['answering', 'slow', 'unreachable']),
      }).annotate({
        description:
          'How the Auth Worker answers from now on: slow holds every check, sign-in, switch and sign-out the app asks, its first check too, until it answers again; unreachable fails each at once, as a request that gets no answer does.',
      }),
      ({ authWorker }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, authWorker })),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const playing = yield* FakeWorld.Playing;
        const scope = yield* Effect.scope;
        const signedIn = yield* mirrored(state);
        yield* Layer.build(remembered(signedIn, playing));
        const cache = Layer.succeedContext(yield* Layer.build(lastSignedIn));
        return Layer.succeed(
          Accounts,
          yield* opened(state, signedIn, cache, scope),
        );
      }),
    ),
});
