import { Schema } from 'effect';
import { ContractSnapshot } from '@kestack/rpc-toolkit/snapshot';

export const Version = Schema.Struct({
  version: Schema.String.check(Schema.isPattern(/^\d+\.\d+$/)),
  changes: Schema.Array(Schema.String),
  breaks: Schema.Array(Schema.String),
});
export type Version = typeof Version.Type;

export const Versions = Schema.Array(Version);
export type Versions = typeof Versions.Type;

export const Contract = Schema.Struct({
  address: Schema.String,
  versions: Versions,
  calls: ContractSnapshot,
});
export type Contract = typeof Contract.Type;

export const Contracts = Schema.Record(Schema.String, Contract);
export type Contracts = typeof Contracts.Type;
