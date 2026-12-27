import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-cloud-ui';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const Connect = Schema.Struct({
  server: Schema.String,
  ui: Schema.Struct({ url: Schema.String, sha256: Schema.String }),
});

export const Release = Schema.Struct({
  connect: Schema.NullOr(Connect),
  hasUpdate: Schema.Boolean,
});

export const CloudServerForCloudUi = RpcGroup.make(
  AboutCall,
  Rpc.make('Release', { success: Release, error: Refused }).pipe(
    Authz.required,
  ),
  Rpc.make('Update', { error: Refused }).pipe(Authz.required),
);

export type Release = typeof Release.Type;
