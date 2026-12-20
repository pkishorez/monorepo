import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-app-server';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const Setup = Schema.Struct({
  port: Schema.Finite,
  key: Schema.String,
  dataFolder: Schema.String,
});

export const ConnectServerForAppServer = RpcGroup.make(
  AboutCall,
  Rpc.make('Setup', {
    payload: { pass: Schema.String },
    success: Setup,
    error: Refused,
    stream: true,
  }),
  Rpc.make('Report', {
    payload: { pass: Schema.String, why: Schema.String },
    error: Refused,
  }),
);

export type Setup = typeof Setup.Type;
