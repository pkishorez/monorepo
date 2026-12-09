import { Schema } from 'effect';

/** A notification did not show or was not scheduled; the message says why. */
export class NotificationError extends Schema.TaggedError<NotificationError>()(
  'NotificationError',
  { message: Schema.String },
) {}

export const toNotificationError = (error: unknown): NotificationError =>
  new NotificationError({
    message:
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'The notification failed.',
  });
