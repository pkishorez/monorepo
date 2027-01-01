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
  .build();

export type UserRecord = typeof UserRecord.Type;
