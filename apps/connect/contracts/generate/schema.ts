import { Schema } from 'effect';
import { ContractSnapshot } from '@kestack/rpc-toolkit/snapshot';

const Names = Schema.Array(Schema.String);

const Revision = Schema.Struct({
  revision: Schema.Int,
  calls: Names,
  deprecated: Names,
  changes: Schema.Struct({
    added: Schema.optionalKey(Names),
    changed: Schema.optionalKey(Names),
    deprecated: Schema.optionalKey(Names),
  }),
});
export type Revision = typeof Revision.Type;

export const Revisions = Schema.Array(Revision);
export type Revisions = typeof Revisions.Type;

const Snapshot = Schema.Struct({
  address: Schema.String,
  calls: ContractSnapshot,
  deprecated: ContractSnapshot,
});
export type Snapshot = typeof Snapshot.Type;

export const Snapshots = Schema.Record(Schema.String, Snapshot);
export type Snapshots = typeof Snapshots.Type;

export const FOR_APPS = [
  'connect-server/for-app-server',
  'connect-ui/for-app-ui',
] as const;

const ConnectNumber = Schema.Struct({
  connect: Schema.Int,
  [FOR_APPS[0]]: Schema.Int,
  [FOR_APPS[1]]: Schema.Int,
});
export type ConnectNumber = typeof ConnectNumber.Type;

export const ConnectNumbers = Schema.Array(ConnectNumber);
export type ConnectNumbers = typeof ConnectNumbers.Type;

export interface Contract extends Snapshot {
  readonly revisions: Revisions;
}

export interface Contracts {
  readonly [name: string]: Contract;
}

export interface Shipped {
  readonly contracts: Contracts;
  readonly numbers: ConnectNumbers;
}
