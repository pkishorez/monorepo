import { Schema } from 'effect';
import { ContractSnapshot } from '@kestack/rpc-toolkit/snapshot';

const versionDated = <Dated extends Schema.Top>(date: Dated) =>
  Schema.Struct({
    version: Schema.String.check(Schema.isPattern(/^\d+\.\d+$/)),
    date,
    why: Schema.String,
    changes: Schema.Array(Schema.String),
    breaks: Schema.Array(Schema.String),
  });

export const Version = versionDated(Schema.NullOr(Schema.String));
export type Version = typeof Version.Type;

export const Versions = Schema.Array(Version);
export type Versions = typeof Versions.Type;

export interface Contract {
  readonly address: string;
  readonly versions: Versions;
  readonly calls: ContractSnapshot;
}
export type Contracts = Readonly<Record<string, Contract>>;

const LiveVersion = versionDated(
  Schema.String.check(
    Schema.isPattern(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
  ),
);

export const LiveContract = Schema.Struct({
  address: Schema.String,
  versions: Schema.Array(LiveVersion),
  calls: ContractSnapshot,
});
export type LiveContract = typeof LiveContract.Type;

export const LiveContracts = Schema.Record(Schema.String, LiveContract);
export type LiveContracts = typeof LiveContracts.Type;
