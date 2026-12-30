import { Effect, Option, type Scope, Semaphore, SubscriptionRef } from 'effect';
import {
  type Account,
  Accounts,
  type AccountsError,
  AccountsState,
  type SignInOptions,
} from './accounts.js';
import type { Snapshot, SourceAccount } from './snapshot.js';

export interface Source {
  readonly read: Effect.Effect<Snapshot, AccountsError>;
  readonly signIn: (
    options: SignInOptions,
    state: AccountsState,
  ) => Effect.Effect<Snapshot, AccountsError>;
  readonly switchTo: (userId: string) => Effect.Effect<Snapshot, AccountsError>;
  readonly signOut: (userId: string) => Effect.Effect<Snapshot, AccountsError>;
  readonly signOutAll: Effect.Effect<Snapshot, AccountsError>;
}

export interface MakeOptions {
  readonly source: Source;
  readonly last: Snapshot | null;
  readonly checkOnStart: boolean | 'by the maker';
  readonly keep?: (snapshot: Snapshot) => Effect.Effect<void>;
  readonly connect?: (
    peers: Peers,
  ) => Effect.Effect<Connection, never, Scope.Scope>;
}

export interface Peers {
  readonly check: Effect.Effect<void>;
  readonly apply: (snapshot: Snapshot) => Effect.Effect<void>;
}

export interface Connection {
  readonly announce: (snapshot: Snapshot) => Effect.Effect<void>;
}

const alone: Connection = { announce: () => Effect.void };

export const signedOut: Snapshot = { active: null, accounts: [] };

const accountOf = ({ id, email, name, image }: SourceAccount): Account => ({
  id,
  email,
  name,
  image,
});

const stateOf = (snapshot: Snapshot): AccountsState => {
  const accounts = snapshot.accounts.map(accountOf);
  const account = accounts.find(({ id }) => id === snapshot.active);
  return account
    ? AccountsState.SignedIn({ active: account, accounts })
    : AccountsState.SignedOut({ accounts });
};

const activeOf = (snapshot: Snapshot | null) => {
  const account = snapshot?.accounts.find(({ id }) => id === snapshot.active);
  return account && accountOf(account);
};

const remembers = (snapshot: Snapshot, before: AccountsState, asked: boolean) =>
  activeOf(snapshot) !== undefined || asked || before._tag === 'Checking';

export const makeAccounts = ({
  source,
  last,
  checkOnStart,
  keep = () => Effect.void,
  connect = () => Effect.succeed(alone),
}: MakeOptions) =>
  Effect.gen(function* () {
    const lastActive = activeOf(last);
    const ref = yield* SubscriptionRef.make<AccountsState>(
      checkOnStart
        ? AccountsState.Checking(lastActive ? { last: lastActive } : {})
        : stateOf(last ?? signedOut),
    );
    let known = last === null ? null : JSON.stringify(last);
    let newestSwitch: { readonly userId: string } | null = null;
    let switchesUnderWay = 0;
    let snapshotsTaken = 0;
    const lock = yield* Semaphore.make(1);
    const serially = lock.withPermit;

    const switching = (state: AccountsState): AccountsState => {
      if (state._tag !== 'SignedIn') return state;
      const { active, accounts } = state;
      const userId = newestSwitch?.userId;
      const to = accounts.find(({ id }) => id === userId && id !== active.id);
      return to
        ? AccountsState.SignedIn({ active, accounts, switchingTo: to })
        : AccountsState.SignedIn({ active, accounts });
    };
    const switchingId = (state: AccountsState) =>
      state._tag === 'SignedIn' ? state.switchingTo?.id : undefined;
    const reshow = SubscriptionRef.updateSome(ref, (state) => {
      const next = switching(state);
      return switchingId(next) === switchingId(state)
        ? Option.none()
        : Option.some(next);
    });

    const apply = (snapshot: Snapshot, asked = false) =>
      SubscriptionRef.get(ref).pipe(
        Effect.flatMap((before) =>
          remembers(snapshot, before, asked) ? keep(snapshot) : Effect.void,
        ),
        Effect.andThen(
          Effect.sync(() => {
            known = JSON.stringify(snapshot);
            snapshotsTaken++;
          }),
        ),
        Effect.andThen(
          SubscriptionRef.setAndGet(ref, switching(stateOf(snapshot))),
        ),
      );

    const { announce } = yield* connect({
      check: Effect.suspend(() => Effect.ignore(check)),
      apply: (snapshot) => {
        const duringSwitch = switchesUnderWay > 0;
        return serially(
          Effect.asVoid(
            duringSwitch
              ? Effect.flatMap(source.read, commit).pipe(
                  Effect.catch(() => apply(snapshot)),
                )
              : apply(snapshot),
          ),
        );
      },
    });

    const commit = (
      snapshot: Snapshot,
      asked = false,
    ): Effect.Effect<AccountsState> =>
      Effect.suspend(() => {
        const changed = JSON.stringify(snapshot) !== known;
        return apply(snapshot, asked).pipe(
          Effect.tap(() => (changed ? announce(snapshot) : Effect.void)),
        );
      });

    const current = SubscriptionRef.get(ref);
    const committed = <E>(answer: Effect.Effect<Snapshot, E>) =>
      serially(Effect.flatMap(answer, commit));
    const check: Effect.Effect<AccountsState, AccountsError> = committed(
      source.read,
    );
    const settle = serially(
      Effect.flatMap(current, (state) =>
        state._tag === 'Checking'
          ? Effect.flatMap(source.read, commit)
          : Effect.succeed(state),
      ),
    );

    if (checkOnStart === true) yield* Effect.forkScoped(Effect.ignore(settle));

    const accounts = Accounts.of({
      state: SubscriptionRef.changes(ref),
      current,
      check,
      signIn: (options = {}) =>
        current.pipe(
          Effect.flatMap((state) => source.signIn(options, state)),
          Effect.flatMap((snapshot) => {
            const seen = snapshotsTaken;
            return serially(
              Effect.suspend(() =>
                snapshotsTaken === seen ? commit(snapshot) : current,
              ),
            );
          }),
          Effect.asVoid,
        ),
      switchTo: (userId) =>
        Effect.suspend(() => {
          const asked = { userId };
          const done = Effect.sync(() => {
            if (newestSwitch === asked) newestSwitch = null;
          });
          newestSwitch = asked;
          switchesUnderWay++;
          return reshow.pipe(
            Effect.andThen(
              serially(
                Effect.suspend(() =>
                  newestSwitch !== asked
                    ? Effect.void
                    : source
                        .switchTo(userId)
                        .pipe(Effect.ensuring(done), Effect.flatMap(commit)),
                ),
              ),
            ),
            Effect.onExit((exit) =>
              exit._tag === 'Success'
                ? Effect.void
                : Effect.andThen(done, reshow),
            ),
            Effect.ensuring(
              Effect.sync(() => {
                switchesUnderWay--;
              }),
            ),
            Effect.asVoid,
          );
        }),
      signOut: (userId) =>
        serially(
          Effect.flatMap(current, (state) => {
            const target =
              userId ?? (state._tag === 'SignedIn' ? state.active.id : null);
            return target === null
              ? Effect.void
              : Effect.asVoid(
                  Effect.flatMap(source.signOut(target), (snapshot) =>
                    commit(snapshot, true),
                  ),
                );
          }),
        ),
      signOutAll: Effect.asVoid(
        serially(
          Effect.flatMap(source.signOutAll, (snapshot) =>
            commit(snapshot, true),
          ),
        ),
      ),
    });

    return { accounts, settle };
  });
