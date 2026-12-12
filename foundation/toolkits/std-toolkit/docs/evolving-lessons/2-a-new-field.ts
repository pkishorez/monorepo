import { Effect, Schema } from 'effect';
import { ESchema } from '@kestack/std-toolkit/eschema';

const User = ESchema.make('User', { name: Schema.String })
  .evolve('v2', { email: Schema.String }, (v1) => ({
    ...v1,
    email: 'unknown@example.com',
  }))
  .evolve('v3', { verified: Schema.Boolean }, (v2) => ({
    ...v2,
    verified: false,
  }))
  .build();

const savedAtV1 = { _v: 'v1', name: 'Bob' };
const user = Effect.runSync(Schema.decodeUnknownEffect(User.schema)(savedAtV1));
const savedAgain = Effect.runSync(Schema.encodeEffect(User.schema)(user));

console.log({ user, savedAgain });
