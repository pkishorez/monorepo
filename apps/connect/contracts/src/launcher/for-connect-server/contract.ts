import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-connect-server';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const Setup = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  token: Schema.String,
  cloud: Schema.String,
  environment: Schema.String,
  folder: Schema.String,
  userFolder: Schema.String,
  connect: Schema.String,
});

export const LauncherForConnectServer = RpcGroup.make(
  AboutCall,
  Rpc.make('GetSetup', {
    payload: { key: Schema.String },
    success: Setup,
    error: Refused,
  }),
  Rpc.make('CheckWithCloud', { error: Refused }),
);

export type Setup = typeof Setup.Type;
