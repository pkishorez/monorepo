import { Schema } from 'effect';

export const Account = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  name: Schema.String,
});

export type Account = typeof Account.Type;
