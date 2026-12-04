import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Accounts as SignedInAccounts } from '@kestack/auth-toolkit/client';
import { browserAccountsTable } from '@kestack/auth-toolkit/client/browser';
import { signIn } from '@kestack/auth-toolkit/fake';
import { Fake } from '@kestack/kabuki/fake';
import { StdTable } from '@kestack/std-toolkit/db';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { ESchema } from '@kestack/std-toolkit/eschema';
import { Accounts } from '../contract/index.ts';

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

const lastSignedIn = bound(browserAccountsTable, 'connect-fake:accounts');

const signInFake = signIn({ cache: lastSignedIn });

type State = Parameters<typeof signInFake.layer>[0];

const remembered = (state: State) =>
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

export const accounts = Fake.make({
  name: 'accounts',
  state: signInFake.state,
  initial: signInFake.initial,
  controls: signInFake.controls,
  layer: (state) =>
    Layer.effect(
      Accounts,
      Effect.gen(function* () {
        return yield* SignedInAccounts;
      }),
    ).pipe(
      Layer.provideMerge(
        signInFake.layer(state).pipe(Layer.provide(remembered(state))),
      ),
    ),
});
