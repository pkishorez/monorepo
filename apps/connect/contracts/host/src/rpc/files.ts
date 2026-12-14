import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  FilePath,
  LinkAsked,
  LinkGiven,
} from '@kestack/connect-plugin-contract/shared';
import { HostRefused, Id } from './refused.js';

export const FILE_PIECE_MAX = 8 * 1024 * 1024;

export const FileRange = Schema.Struct({
  offset: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
  length: Schema.Finite.check(
    Schema.isGreaterThan(0),
    Schema.isLessThanOrEqualTo(FILE_PIECE_MAX),
  ),
});
export type FileRange = typeof FileRange.Type;

export const FileAsked = Schema.Struct({
  computer: Id,
  path: FilePath,
  range: Schema.optionalKey(FileRange),
});
export type FileAsked = typeof FileAsked.Type;

export const FilePart = Schema.Union([
  Schema.TaggedStruct('Head', {
    size: Schema.NullOr(Schema.Finite),
    type: Schema.NullOr(Schema.String),
  }),
  Schema.TaggedStruct('Bytes', { bytes: Schema.Uint8Array }),
]);
export type FilePart = typeof FilePart.Type;

export class FileNotFound extends Schema.TaggedError<FileNotFound>()(
  'FileNotFound',
  { path: Schema.String },
) {}

export const FilesRpc = RpcGroup.make(
  Rpc.make('ReadFile', {
    payload: FileAsked,
    success: FilePart,
    error: Schema.Union([FileNotFound, HostRefused]),
    stream: true,
  }),
  Rpc.make('FileLink', {
    payload: LinkAsked,
    success: LinkGiven,
    error: Schema.Union([FileNotFound, HostRefused]),
  }),
);
