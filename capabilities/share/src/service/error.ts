import { Schema } from 'effect';

/** Sharing did not happen. `Cancelled`: the person closed the sheet. `Failed`: anything else. */
export class ShareError extends Schema.TaggedError<ShareError>()('ShareError', {
  reason: Schema.Literals(['Cancelled', 'Failed']),
  message: Schema.String,
}) {}
