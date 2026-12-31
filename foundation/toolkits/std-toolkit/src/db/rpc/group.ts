import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import type { RpcClient, RpcClientError } from 'effect/rpc';
import { StoredItemSchema } from '../std-table/index.js';

const key = Schema.Struct({ pk: Schema.String, sk: Schema.String });
const index = { name: Schema.String, ...key.fields };
const layout = Schema.Struct({
  logicalName: Schema.String,
  version: Schema.optionalKey(Schema.Int),
  primary: key,
  localSecondaryIndexes: Schema.Record(
    Schema.String,
    Schema.Struct({ ...index, kind: Schema.Literal('lsi') }),
  ),
  globalSecondaryIndexes: Schema.Record(
    Schema.String,
    Schema.Struct({ ...index, kind: Schema.Literal('gsi') }),
  ),
});
const condition = Schema.Union([
  Schema.Struct({ kind: Schema.Literals(['not-exists', 'exists']) }),
  Schema.Struct({ kind: Schema.Literal('updated'), value: Schema.String }),
]);
const put = {
  item: StoredItemSchema,
  condition: Schema.optionalKey(condition),
};
const transaction = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('put'), ...put }),
  Schema.Struct({ kind: Schema.Literal('check'), key, condition }),
  Schema.Struct({ kind: Schema.Literal('delete'), key }),
]);
const consistent = Schema.optionalKey(Schema.Boolean);
const query = Schema.Struct({
  index: Schema.optionalKey(Schema.String),
  pk: Schema.String,
  sort: Schema.optionalKey(
    Schema.Union([
      Schema.Struct({
        operator: Schema.Literals(['=', '<', '<=', '>', '>=', 'beginsWith']),
        value: Schema.String,
      }),
      Schema.Struct({
        operator: Schema.Literal('between'),
        value: Schema.Tuple([Schema.String, Schema.String]),
      }),
    ]),
  ),
  descending: Schema.Boolean,
  limit: Schema.Int,
  consistent,
  startAfter: Schema.optionalKey(
    Schema.Struct({
      ...key.fields,
      indexSk: Schema.optionalKey(Schema.String),
    }),
  ),
});
const scan = Schema.Struct({
  limit: Schema.Int,
  startAfter: Schema.optionalKey(key),
  segment: Schema.optionalKey(Schema.Int),
  totalSegments: Schema.optionalKey(Schema.Int),
  consistent,
});
const page = Schema.Struct({
  items: Schema.Array(StoredItemSchema),
  hasMore: Schema.Boolean,
});
const error = Schema.Union([
  Schema.TaggedStruct('ConditionFailure', {
    outcomes: Schema.optionalKey(
      Schema.Array(
        Schema.Struct({
          status: Schema.Literals(['passed', 'failed', 'not-evaluated']),
          detail: Schema.optionalKey(Schema.String),
        }),
      ),
    ),
  }),
  Schema.TaggedStruct('OperationFailure', {}),
]);
const name = Schema.String;
const table = { name, snapshot: Schema.Boolean };
export const group = RpcGroup.make(
  Rpc.make('Open', {
    payload: layout,
    success: Schema.Literals(['prepared', 'dynamic']),
    error,
  }),
  Rpc.make('Reconcile', { payload: { name }, error }),
  Rpc.make('Wipe', {
    payload: {
      name,
      entity: Schema.optionalKey(Schema.String),
      expected: Schema.NullOr(Schema.String),
    },
    error,
  }),
  Rpc.make('GetItem', {
    payload: { ...table, key, consistent },
    success: Schema.NullOr(StoredItemSchema),
    error,
  }),
  Rpc.make('QueryItems', {
    payload: { ...table, query },
    success: page,
    error,
  }),
  Rpc.make('ScanItems', { payload: { ...table, scan }, success: page, error }),
  Rpc.make('WriteItem', {
    payload: { ...table, put: Schema.Struct(put) },
    error,
  }),
  Rpc.make('TransactWriteItems', {
    payload: { ...table, items: Schema.Array(transaction) },
    error,
  }),
  Rpc.make('HardDeleteItem', { payload: { ...table, key }, error }),
  Rpc.make('HardDeleteEntityItems', {
    payload: { ...table, entity: Schema.String },
    success: Schema.Int,
    error,
  }),
  Rpc.make('HardDeleteAllItems', {
    payload: table,
    success: Schema.Int,
    error,
  }),
).prefix('StdTable.');
export type Client = RpcClient.FromGroup<
  typeof group,
  RpcClientError.RpcClientError
>;
export type Failure = typeof error.Type;
