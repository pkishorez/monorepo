import { Schema } from 'effect';
import type { Account } from './accounts.js';

export type SourceAccount = Account;

export const AccountSchema = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  name: Schema.String,
  image: Schema.NullOr(Schema.String),
}) satisfies Schema.Codec<SourceAccount, unknown>;

export const SnapshotSchema = Schema.Struct({
  active: Schema.NullOr(Schema.String),
  accounts: Schema.Array(AccountSchema),
});

export interface Snapshot {
  readonly active: string | null;
  readonly accounts: ReadonlyArray<SourceAccount>;
}
