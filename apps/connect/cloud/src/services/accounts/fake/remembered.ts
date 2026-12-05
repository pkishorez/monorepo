import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { browserAccountsTable } from '@kestack/auth-toolkit/client/browser';
import type { CacheStorage } from '@kestack/auth-toolkit/client/browser';
import { signIn } from '@kestack/auth-toolkit/fake';
import { StdTable } from '@kestack/std-toolkit/db';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { ESchema } from '@kestack/std-toolkit/eschema';

const bound = <T extends Parameters<typeof IDB.bind>[0]>(
  table: T,
  databaseName: string,
) =>
  Layer.unwrap(
    Effect.sync(
      () =>
        IDB.bind(table, {
          database: IDB.database({ databaseName }),
          mode: 'disposable',
        }).layer,
    ),
  );

const SignedInHere = ESchema.make('FakeAuthWorker', {
  accounts: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      email: Schema.String,
      name: Schema.String,
    }),
  ),
  active: Schema.NullOr(Schema.String),
}).build();

const authWorkerDefinition = StdTable.define('connect-fake-auth-worker')
  .primary('pk', 'sk')
  .build();

const authWorkerTable = StdTable.make(authWorkerDefinition, {
  signedInHere: authWorkerDefinition
    .singleEntity(SignedInHere)
    .default({ accounts: [], active: null }),
});

const authWorker = bound(authWorkerTable, 'connect-fake:auth-worker');

export const signInFake = signIn();

export type SignInState = (typeof signInFake)['initial'];

export const lastSignedIn = (playing: boolean): CacheStorage =>
  playing
    ? Layer.unwrap(Effect.sync(() => Memory.bind(browserAccountsTable).layer))
    : bound(browserAccountsTable, 'connect-fake:accounts');

const keptInIndexedDB = (state: SubscriptionRef.SubscriptionRef<SignInState>) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const saved = yield* authWorkerTable.signedInHere
        .get()
        .pipe(Effect.option);
      if (saved._tag === 'Some')
        yield* SubscriptionRef.update(state, (now) => ({
          ...now,
          accounts: saved.value.value.accounts,
          active: saved.value.value.active,
        }));
      yield* Effect.forkScoped(
        Stream.runForEach(
          SubscriptionRef.changes(state),
          ({ accounts, active }) =>
            authWorkerTable.signedInHere
              .put({ accounts, active })
              .pipe(Effect.ignore),
        ),
      );
    }),
  ).pipe(Layer.provide(authWorker));

export const remembered = (
  state: SubscriptionRef.SubscriptionRef<SignInState>,
  playing: boolean,
) => (playing ? Layer.empty : keptInIndexedDB(state));
