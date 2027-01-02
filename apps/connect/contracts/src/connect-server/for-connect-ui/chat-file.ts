import { Schema } from 'effect';

export const FileId = Schema.String.check(
  Schema.isPattern(/^[a-z0-9_-]{1,64}$/),
);

export const ChatFile = Schema.Struct({
  fileId: FileId,
  name: Schema.String,
  mediaType: Schema.String,
  bytes: Schema.Finite,
});

export type ChatFile = typeof ChatFile.Type;
