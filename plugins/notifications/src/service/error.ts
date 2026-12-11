import { Schema } from 'effect';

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
