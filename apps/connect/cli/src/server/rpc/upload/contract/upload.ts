import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz, type Guarded } from '@kestack/auth-toolkit';
import { PluginHash, PluginName } from '@kestack/connect-plugin';

export const UPLOAD_PATH = '/rpc/upload';

export const UPLOAD_LIMIT = 10 * 1024 * 1024;

export const OwnPlugin = Schema.Struct({
  name: PluginName,
  id: PluginName,
  title: Schema.String,
  about: Schema.String,
  hash: PluginHash,
  owner: Schema.String,
  uploadedAt: Schema.Finite,
  fresh: Schema.Boolean,
});
export type OwnPlugin = typeof OwnPlugin.Type;

export const Uploaded = Schema.Struct({
  name: PluginName,
  id: PluginName,
  hash: PluginHash,
  owner: Schema.String,
  fresh: Schema.Boolean,
});
export type Uploaded = typeof Uploaded.Type;

export class UploadRefused extends Schema.TaggedError<UploadRefused>()(
  'UploadRefused',
  { why: Schema.String },
) {}

export class NotYours extends Schema.TaggedError<NotYours>()('NotYours', {
  plugin: Schema.String,
}) {}

const Rpcs = RpcGroup.make(
  Rpc.make('Upload', {
    payload: {
      files: Schema.Record(Schema.String, Schema.Uint8Array),
      force: Schema.Boolean,
    },
    success: Uploaded,
    error: UploadRefused,
  }),
  Rpc.make('Yours', {
    success: Schema.Array(OwnPlugin),
  }),
  Rpc.make('Delete', {
    payload: { plugin: Schema.String.check(Schema.isMaxLength(128)) },
    success: Schema.Void,
    error: NotYours,
  }),
);

export const UploadApi: Guarded<typeof Rpcs> = Authz.required(Rpcs);
