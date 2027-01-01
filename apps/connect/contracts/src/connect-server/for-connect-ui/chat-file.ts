import { Schema } from 'effect';

export const ChatFile = Schema.Struct({
  fileId: Schema.String,
  name: Schema.String,
  mediaType: Schema.String,
  bytes: Schema.Finite,
});

export type ChatFile = typeof ChatFile.Type;
