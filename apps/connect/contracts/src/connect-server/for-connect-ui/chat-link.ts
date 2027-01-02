import { Schema } from 'effect';

export const FILES_PREFIX = '/files';

export const ChatLink = Schema.Struct({
  address: Schema.String,
  until: Schema.Finite,
  name: Schema.String,
  mediaType: Schema.String,
  bytes: Schema.Finite,
});

export type ChatLink = typeof ChatLink.Type;
