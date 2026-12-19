import { DateTime, Schema } from 'effect';

export const Info = Schema.Struct({
  name: Schema.String,
  url: Schema.String,
  file: Schema.String,
  sha256: Schema.String,
  size: Schema.Number,
  downloadedAt: Schema.DateTimeUtcFromString,
  lastUsedAt: Schema.DateTimeUtcFromString,
});

const NEVER = DateTime.makeUnsafe(0);

export const info = {
  schema: Info,
  default: {
    name: '',
    url: '',
    file: '',
    sha256: '',
    size: 0,
    downloadedAt: NEVER,
    lastUsedAt: NEVER,
  },
};
