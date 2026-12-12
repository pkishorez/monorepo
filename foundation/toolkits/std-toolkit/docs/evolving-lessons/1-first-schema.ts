import { Effect, Schema } from 'effect';
import { ESchema } from '@kestack/std-toolkit/eschema';

const User = ESchema.make('User', {
  name: Schema.String,
  email: Schema.String,
}).build();

const stored = Effect.runSync(
  Schema.encodeEffect(User.schema)({
    name: 'Alice',
    email: 'alice@example.com',
  }),
);
const user = Effect.runSync(Schema.decodeUnknownEffect(User.schema)(stored));

console.log({ stored, user });
