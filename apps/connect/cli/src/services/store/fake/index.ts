import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { ConnectionOwnedByAnother, Store } from '../contract/index.js';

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

const OF_PLUGIN = Schema.Struct({ plugin: Schema.String });

const withForced =
  (
    change: (
      plugins: ReadonlyArray<string>,
      plugin: string,
    ) => ReadonlyArray<string>,
  ) =>
  (plugin: string, state: SubscriptionRef.SubscriptionRef<StoreState>) =>
    SubscriptionRef.update(state, (now) => ({
      ...now,
      forced: [...change(now.forced, plugin)],
    }));

const forcing = withForced((plugins, plugin) => [
  ...plugins.filter((each) => each !== plugin),
  plugin,
]);

const unforcing = withForced((plugins, plugin) =>
  plugins.filter((each) => each !== plugin),
);

export const store = Fake.make({
  name: 'store',
  state: StoreState,
  initial: {
    connection: null,
    claims: 0,
    forced: [],
    agentsOn: [],
    models: [],
  },
  controls: {
    Forget: Fake.control(StoreState, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, connection: null })),
    ),
    ForceUpdate: Fake.control(StoreState, OF_PLUGIN, ({ plugin }, state) =>
      forcing(plugin, state),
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
        forced: Effect.map(SubscriptionRef.get(state), ({ forced }) => forced),
        force: (plugin) => forcing(plugin, state),
        unforce: (plugin) => unforcing(plugin, state),
        agentsOn: Effect.map(
          SubscriptionRef.get(state),
          ({ agentsOn }) => agentsOn,
        ),
        keepAgentsOn: (providers) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            agentsOn: [...providers],
          })),
        models: Effect.map(SubscriptionRef.get(state), ({ models }) => models),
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
