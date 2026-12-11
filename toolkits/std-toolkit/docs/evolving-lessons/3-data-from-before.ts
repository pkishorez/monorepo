import { Effect, Schema } from 'effect';
import { ESchema } from '@kestack/std-toolkit/eschema';

const User = ESchema.make('User', { name: Schema.String })
  .evolve('v2', { email: Schema.String }, (v1) => ({
    ...v1,
    email: 'unknown@example.com',
  }))
  .build();

const read = Schema.decodeUnknownEffect(User.schema);
const user = Effect.runSync(read({ name: 'Bob' }));
const unlikeV1 = Effect.runSync(Effect.result(read({ fullName: 'Bob' })));

console.log({ user, unlikeV1: unlikeV1._tag });
