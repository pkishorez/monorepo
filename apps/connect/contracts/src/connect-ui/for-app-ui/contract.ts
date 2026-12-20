import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const HANDSHAKE = 'connect/for-app-ui';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const AppServer = Schema.Struct({
  url: Schema.String,
  key: Schema.String,
});

const Pattern = Schema.Literals([
  'light',
  'medium',
  'heavy',
  'success',
  'error',
]);

export const ConnectUiForAppUi = RpcGroup.make(
  AboutCall,
  Rpc.make('AppServer', { success: AppServer, error: Refused, stream: true }),
  Rpc.make('PlayHaptic', { payload: { pattern: Pattern }, error: Refused }),
);

export type AppServer = typeof AppServer.Type;
export type Pattern = typeof Pattern.Type;
