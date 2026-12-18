import { Schema } from 'effect';
import { ContractSnapshot } from '@kestack/rpc-toolkit/snapshot';

const Text = Schema.NonEmptyString.check(Schema.isMaxLength(2000));

export const Change = Schema.Struct({
  impact: Schema.Literals(['major', 'minor']),
  where: Text,
  what: Text,
});
export type Change = typeof Change.Type;

export const Release = Schema.Struct({
  version: Schema.String.check(Schema.isPattern(/^\d+\.\d+\.\d+$/)),
  dependsOn: Schema.Record(
    Schema.String,
    Schema.String.check(Schema.isPattern(/^\d+\.\d+\.x$/)),
  ),
  date: Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/)),
  why: Text,
  changes: Schema.Array(Change),
  contract: Schema.optionalKey(
    Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/)),
  ),
});
export type Release = typeof Release.Type;

export const ReleaseLog = Schema.Array(Release);
export type ReleaseLog = typeof ReleaseLog.Type;

export const Contracts = Schema.Record(Schema.String, ContractSnapshot);
export type Contracts = typeof Contracts.Type;

export const Layer = Schema.Struct({
  releases: ReleaseLog,
  contracts: Contracts,
});
export type Layer = typeof Layer.Type;

export const Releases = Schema.Record(Schema.String, Layer);
export type Releases = typeof Releases.Type;
