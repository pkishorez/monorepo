import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { browserAccountsTable } from '@kestack/auth-toolkit/client/browser';
import { signIn } from '@kestack/auth-toolkit/fake';
import { StdTable } from '@kestack/std-toolkit/db';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { ESchema } from '@kestack/std-toolkit/eschema';
import { Databases } from '../../databases/contract/index.ts';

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

const authWorker = Layer.unwrap(
  Effect.sync(
    () =>
      IDB.bind(authWorkerTable, {
        database: IDB.database({ databaseName: 'connect-fake-auth-worker' }),
        mode: 'disposable',
      }).layer,
  ),
);

export const signInFake = signIn();

export type SignInState = (typeof signInFake)['initial'];

export const lastSignedIn = Layer.unwrap(
  Effect.gen(function* () {
    const databases = yield* Databases;
    return IDB.bind(browserAccountsTable, {
      database: databases.database('device'),
      mode: 'disposable',
    }).layer;
  }),
);

const keptInIndexedDB = (state: SubscriptionRef.SubscriptionRef<SignInState>) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const saved = yield* authWorkerTable.entities.signedInHere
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
            authWorkerTable.entities.signedInHere
              .set({ accounts, active })
              .pipe(Effect.ignore),
        ),
      );
    }),
  ).pipe(Layer.provide(authWorker));

export const remembered = (
  state: SubscriptionRef.SubscriptionRef<SignInState>,
  playing: boolean,
) => (playing ? Layer.empty : keptInIndexedDB(state));
