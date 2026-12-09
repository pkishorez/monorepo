import { Schema } from 'effect';

/** Why a call failed: the id is taken, unknown, or the platform refused the request. */
export class SyncError extends Schema.TaggedError<SyncError>()('SyncError', {
  reason: Schema.Literals(['Exists', 'NotFound', 'Failed']),
  message: Schema.String,
}) {}

/** Reads the `code` a Capacitor plugin call rejected with. */
export const toSyncError = (error: unknown): SyncError => {
  const code = (error as { code?: unknown } | null)?.code;
  const reason = code === 'Exists' || code === 'NotFound' ? code : 'Failed';
  const message = error instanceof Error ? error.message : String(error);
  return new SyncError({ reason, message });
};
