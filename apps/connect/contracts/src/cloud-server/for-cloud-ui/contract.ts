import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-cloud-ui';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const Connect = Schema.Struct({
  serverSha256: Schema.String,
  ui: Schema.Struct({ url: Schema.String, sha256: Schema.String }),
});

export const Release = Schema.Struct({
  connect: Schema.NullOr(Connect),
  hasUpdate: Schema.Boolean,
});

const ReleaseCalls = RpcGroup.make(
  Rpc.make('Get', { success: Release, error: Refused }).pipe(Authz.required),
  Rpc.make('Update', { error: Refused }).pipe(Authz.required),
).prefix('Release.');

export const CloudServerForCloudUi = RpcGroup.make(
  AboutCall.pipe(Authz.public),
).merge(ReleaseCalls);

export type Release = typeof Release.Type;
