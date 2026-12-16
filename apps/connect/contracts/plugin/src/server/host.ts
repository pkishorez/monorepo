import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Detail, ModelChoice, StatusKind } from '../shared/index.js';
import hostApi from './host-api.snapshot.json' with { type: 'json' };

export const HOST_PATH = '/rpc';

export const HOST_API_GENERATION: number = hostApi.generation;

export const HostStatus = Schema.Union([
  Schema.TaggedStruct('Line', { text: Detail, kind: StatusKind }),
  Schema.TaggedStruct('Ready', {}),
  Schema.TaggedStruct('Failed', { why: Detail }),
  Schema.TaggedStruct('Starting', { line: Detail }),
]);
export type HostStatus = typeof HostStatus.Type;

export class UnknownToken extends Schema.TaggedError<UnknownToken>()(
  'UnknownToken',
  {},
) {}

export const HostApi = RpcGroup.make(
  Rpc.make('SetStatus', {
    payload: { status: HostStatus },
    success: Schema.Void,
    error: UnknownToken,
  }),
  Rpc.make('Credential', {
    success: Schema.String,
    error: UnknownToken,
  }),
  Rpc.make('Models', {
    success: Schema.Array(ModelChoice),
    error: UnknownToken,
  }),
);
