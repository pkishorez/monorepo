import { Schema } from 'effect';

export class HostRefused extends Schema.TaggedError<HostRefused>()(
  'HostRefused',
  { why: Schema.String },
) {}

export const Id = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(512),
);
