import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { HostRefused, Id } from './refused.js';

export const Encoded = Schema.Json;
export type Encoded = typeof Encoded.Type;

export const CallAsked = Schema.Struct({
  computer: Id,
  action: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(128)),
  input: Schema.optionalKey(Encoded),
});
export type CallAsked = typeof CallAsked.Type;

export class CallFailed extends Schema.TaggedError<CallFailed>()('CallFailed', {
  error: Encoded,
}) {}

const Failed = Schema.Union([CallFailed, HostRefused]);

export const RestartAsked = Schema.Struct({ computer: Id });
export type RestartAsked = typeof RestartAsked.Type;

export const CallsRpc = RpcGroup.make(
  Rpc.make('Call', {
    payload: CallAsked,
    success: Encoded,
    error: Failed,
  }),
  Rpc.make('Stream', {
    payload: CallAsked,
    success: Encoded,
    error: Failed,
    stream: true,
  }),
  Rpc.make('Restart', {
    payload: RestartAsked,
    success: Schema.Void,
    error: HostRefused,
  }),
);
