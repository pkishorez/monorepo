import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  ConnectionOwnedByAnother,
  type ForcedChange,
  Store,
} from '../contract/index.js';

const forcedAfter = (
  plugins: ReadonlyArray<string>,
  { add, remove }: ForcedChange,
) => [
  ...plugins.filter((each) => !remove.includes(each) && !add.includes(each)),
  ...add,
];

export const StoreState = Schema.Struct({
  connection: Schema.NullOr(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      owner: Schema.Struct({ id: Schema.String, email: Schema.String }),
      cloud: Schema.String,
      startedAt: Schema.Finite,
    }),
  ),
  claims: Schema.Finite,
  slow: Schema.Boolean,
  forced: Schema.Array(Schema.String),
  agentsOn: Schema.Array(Schema.String),
  models: Schema.Array(
    Schema.Struct({
      provider: Schema.String,
      model: Schema.String,
      effort: Schema.optionalKey(Schema.String),
    }),
  ),
});

const read = <A>(
  state: SubscriptionRef.SubscriptionRef<StoreState>,
  pick: (now: StoreState) => A,
) =>
  SubscriptionRef.changes(state).pipe(
    Stream.filter((now) => !now.slow),
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.orDie,
    Effect.map(pick),
  );

const forcing =
  (plugin: string) => (state: SubscriptionRef.SubscriptionRef<StoreState>) =>
    SubscriptionRef.update(state, (now) => ({
      ...now,
      forced: [...now.forced.filter((each) => each !== plugin), plugin],
    }));

export const store = Fake.make({
  name: 'store',
  state: StoreState,
  initial: {
    connection: null,
    claims: 0,
    slow: false,
    forced: [],
    agentsOn: ['claude'],
    models: [{ provider: 'claude', model: 'claude-small' }],
  },
  controls: {
    DiskSlows: Fake.control(StoreState, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, slow: true })),
    ),
    DiskCatchesUp: Fake.control(StoreState, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, slow: false })),
    ),
    Forget: Fake.control(StoreState, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, connection: null })),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Store,
      Store.of({
        connection: Effect.map(
          SubscriptionRef.get(state),
          ({ connection }) => connection,
        ),
        claim: ({ owner, cloud, name, startedAt }) =>
          Effect.gen(function* () {
            const now = yield* SubscriptionRef.get(state);
            const kept = now.connection;
            if (kept !== null && kept.owner.id !== owner.id)
              return yield* new ConnectionOwnedByAnother({
                owner: kept.owner.email,
                user: owner.email,
              });
            const connection = kept ?? {
              id: `connection-${now.claims + 1}`,
              name,
              owner: { id: owner.id, email: owner.email },
              cloud,
              startedAt,
            };
            yield* SubscriptionRef.set(state, {
              ...now,
              connection,
              claims: now.claims + 1,
            });
            return { id: connection.id, name: connection.name };
          }),
        forget: SubscriptionRef.update(state, (now) => ({
          ...now,
          connection: null,
        })),
        authWorker: () => Effect.succeed(null),
        keepAuthWorker: () => Effect.void,
        forced: read(state, ({ forced }) => forced),
        force: (plugin) => forcing(plugin)(state),
        keepForced: (change) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            forced: forcedAfter(now.forced, change),
          })),
        agentsOn: read(state, ({ agentsOn }) => agentsOn),
        keepAgentsOn: (providers) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            agentsOn: [...providers],
          })),
        models: read(state, ({ models }) => models),
        keepModels: (models) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            models: models.map((model) => ({ ...model })),
          })),
        signInTable: Layer.empty as never,
      }),
    ),
});

export type StoreState = typeof StoreState.Type;
