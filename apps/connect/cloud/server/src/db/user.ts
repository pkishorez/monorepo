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
  .build();
