import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Versions = Schema.Struct({
  connect: Schema.String,
  apps: Schema.Record(Schema.String, Schema.String),
});

export const UserRecord = EntityESchema.make('User', 'userId', {
  versions: Versions,
})
  .evolve(
    'v2',
    { versions: null, release: Schema.NullOr(Schema.String) },
    ({ userId }) => ({ userId, release: null }),
  )
  .evolve(
    'v3',
    { apps: Schema.Record(Schema.String, Schema.String) },
    (user) => ({ ...user, apps: {} }),
  )
  .evolve(
    'v4',
    {
      favourites: Schema.Array(
        Schema.Struct({
          computerId: Schema.String,
          agentId: Schema.String,
          kind: Schema.String,
          model: Schema.NullOr(Schema.String),
          effort: Schema.NullOr(Schema.String),
          speed: Schema.NullOr(Schema.String),
          webSearch: Schema.NullOr(Schema.Boolean),
          seenAs: Schema.Struct({
            agent: Schema.String,
            model: Schema.String,
          }),
        }),
      ),
    },
    (user) => ({ ...user, favourites: [] }),
  )
  .evolve(
    'v5',
    {
      favourites: Schema.Array(
        Schema.Struct({
          computerId: Schema.String,
          agentId: Schema.String,
          model: Schema.String,
          effort: Schema.NullOr(Schema.String),
          speed: Schema.NullOr(Schema.String),
          seenAs: Schema.Struct({
            agent: Schema.String,
            model: Schema.String,
          }),
        }),
      ),
    },
    ({ favourites, ...user }) => ({
      ...user,
      favourites: favourites
        .flatMap(({ kind, model, webSearch: _webSearch, ...kept }) =>
          kind === 'Claude' && model !== null ? [{ ...kept, model }] : [],
        )
        .filter(
          (one, at, all) =>
            all.findIndex(
              ({ computerId, agentId, model }) =>
                computerId === one.computerId &&
                agentId === one.agentId &&
                model === one.model,
            ) === at,
        ),
    }),
  )
  .build();

export type UserRecord = typeof UserRecord.Type;
