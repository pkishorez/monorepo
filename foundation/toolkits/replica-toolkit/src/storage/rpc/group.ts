import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import type { RpcClient, RpcClientError } from 'effect/rpc';

const row = Schema.Struct({ id: Schema.String, value: Schema.Unknown });
const fields = Schema.Array(Schema.String);
const filter = Schema.Struct({
  index: fields,
  values: Schema.Array(Schema.Array(Schema.Unknown)),
});
const change = Schema.Struct({
  put: Schema.Array(row),
  remove: fields,
  meta: Schema.Record(Schema.String, Schema.Unknown),
});
const event = Schema.Union([
  Schema.TaggedStruct('Opened', { handle: Schema.Int, path: Schema.String }),
  Schema.TaggedStruct('Change', { change }),
  Schema.TaggedStruct('Removed', {}),
]);
const error = Schema.Struct({ message: Schema.String });
const handle = Schema.Int;
const under = Schema.String;
const topic = Schema.String;

export const group = RpcGroup.make(
  Rpc.make('Info', {
    success: Schema.Struct({
      engine: Schema.Literals(['memory', 'idb', 'opfs']),
    }),
    error,
  }),
  Rpc.make('Open', {
    payload: {
      path: Schema.String,
      shape: Schema.String,
      indexes: Schema.Array(fields),
    },
    stream: true,
    success: event,
    error,
  }),
  Rpc.make('Read', {
    payload: { handle, filter: Schema.optionalKey(filter) },
    success: Schema.Array(row),
    error,
  }),
  Rpc.make('Get', {
    payload: { handle, id: Schema.String },
    success: Schema.NullOr(row),
    error,
  }),
  Rpc.make('Meta', {
    payload: { handle, key: Schema.String },
    success: Schema.Struct({ value: Schema.optionalKey(Schema.Unknown) }),
    error,
  }),
  Rpc.make('Write', { payload: { handle, change }, error }),
  Rpc.make('List', { payload: { under }, success: fields, error }),
  Rpc.make('Remove', { payload: { under }, error }),
  Rpc.make('Lock', {
    payload: { name: Schema.String },
    stream: true,
    success: Schema.Literals(['Waiting', 'Held']),
    error,
  }),
  Rpc.make('Send', { payload: { topic, message: Schema.Unknown }, error }),
  Rpc.make('Listen', {
    payload: { topic },
    stream: true,
    success: Schema.Unknown,
    error,
  }),
).prefix('Replica.');

export type Client = RpcClient.FromGroup<
  typeof group,
  RpcClientError.RpcClientError
>;
export type Event = typeof event.Type;
