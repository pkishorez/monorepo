import { Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import { encodedPath } from '@kestack/connect-protocol/forward';
import type { DoorFetch } from '../../../../services/host/contract/index.js';
import type { HostService } from '../../../../services/host/contract/index.js';
import { KeepingRecord } from './records.js';
import type { Writer } from './writer.js';

export const KeptFile = Schema.Union([
  Schema.TaggedStruct('Keeping', {
    key: Schema.String,
    title: Schema.String,
    progress: Schema.NullOr(Schema.Finite),
  }),
  Schema.TaggedStruct('Kept', {
    key: Schema.String,
    title: Schema.String,
    size: Schema.Finite,
  }),
  Schema.TaggedStruct('Failed', {
    key: Schema.String,
    title: Schema.String,
    why: Schema.String,
  }),
]);
export type KeptFile = typeof KeptFile.Type;

export const Begun = Schema.Union([
  Schema.TaggedStruct('Asked', {}),
  Schema.TaggedStruct('Found', { title: Schema.String, size: Schema.Finite }),
  Schema.TaggedStruct('Left', {
    record: KeepingRecord,
    resume: Schema.Boolean,
  }),
]);
export type Begun = typeof Begun.Type;

export class KeepFailed extends Schema.TaggedError<KeepFailed>()('KeepFailed', {
  why: Schema.String,
}) {}

export interface ToKeep {
  readonly key: string;
  readonly title: string;
  readonly path: string;
}

export interface Keeper {
  readonly keep: (file: ToKeep) => Effect.Effect<void, KeepFailed>;
  readonly kept: Stream.Stream<ReadonlyArray<KeptFile>>;
  readonly get: (key: string) => Effect.Effect<File, KeepFailed>;
  readonly drop: (key: string) => Effect.Effect<void>;
  readonly link: (path: string) => Effect.Effect<string, KeepFailed>;
}

export interface Place {
  readonly computer: string;
  readonly folder: ReadonlyArray<string>;
  readonly directory: () => Promise<FileSystemDirectoryHandle | null>;
  readonly writer: () => Writer | null;
  readonly host: () => HostService | null;
  readonly fetch: DoorFetch;
  readonly onLocalPage?: boolean | undefined;
  readonly reachable?: Stream.Stream<boolean> | undefined;
}

export const filesUrl = (computer: string, path: string) =>
  `/c/${encodeURIComponent(computer)}/files/${encodedPath(path)}`;
