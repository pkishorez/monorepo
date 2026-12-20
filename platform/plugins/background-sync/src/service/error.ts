import { Schema } from 'effect';

export class SyncError extends Schema.TaggedError<SyncError>()('SyncError', {
  reason: Schema.Literals(['Exists', 'NotFound', 'Failed']),
  message: Schema.String,
}) {}

export const toSyncError = (error: unknown): SyncError => {
  const code = (error as { code?: unknown } | null)?.code;
  const reason = code === 'Exists' || code === 'NotFound' ? code : 'Failed';
  const message = error instanceof Error ? error.message : String(error);
  return new SyncError({ reason, message });
};
