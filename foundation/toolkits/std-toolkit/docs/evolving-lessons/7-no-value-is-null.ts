import { Effect, Schema } from 'effect';
import { ESchema } from '@kestack/std-toolkit/eschema';

const Profile = ESchema.make('Profile', { name: Schema.String })
  .evolve('v2', { bio: Schema.NullOr(Schema.String) }, (v1) => ({
    ...v1,
    bio: null,
  }))
  .build();

const profile = Effect.runSync(
  Schema.decodeUnknownEffect(Profile.schema)({ _v: 'v1', name: 'Al' }),
);

console.log({ profile });
