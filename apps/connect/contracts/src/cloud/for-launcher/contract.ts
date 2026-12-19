import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-launcher';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const ExpectedVersions = Schema.Struct({
  launcher: Schema.String,
  connect: Schema.Struct({
    version: Schema.String,
    url: Schema.String,
    sha256: Schema.String,
  }),
});

const ComputerReport = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  launcherVersion: Schema.String,
  connect: Schema.Struct({
    version: Schema.String,
    status: Schema.String,
    why: Schema.NullOr(Schema.String),
  }),
});

export const CloudForLauncher = RpcGroup.make(
  AboutCall,
  Rpc.make('GetExpectedVersions', {
    success: ExpectedVersions,
    error: Refused,
  }).pipe(Authz.required),
  Rpc.make('ReportComputer', {
    payload: ComputerReport,
    error: Refused,
  }).pipe(Authz.required),
);

export type ExpectedVersions = typeof ExpectedVersions.Type;
export type ComputerReport = typeof ComputerReport.Type;
