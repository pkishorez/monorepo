import type { Job } from '../../../contract/index.ts';

/** A job as the outbox keeps it: the public job plus when it may next be tried. */
export interface Stored extends Job {
  readonly nextAt: number;
}

/** What one try came back with: an HTTP status, or a network error. */
export type Outcome =
  | { readonly status: number }
  | { readonly status: null; readonly error: string };

export const MAX_ATTEMPTS = 10;
const BASE_DELAY = 1_000;
const MAX_DELAY = 5 * 60_000;

/** 2xx is sent; network errors, 408, 429 and 5xx are worth another try; any other status is final. */
export const classify = (
  status: number | null,
): 'sent' | 'retry' | 'failed' => {
  if (status === null) return 'retry';
  if (status >= 200 && status < 300) return 'sent';
  if (status === 408 || status === 429 || status >= 500) return 'retry';
  return 'failed';
};

/** Wait before the next try, after `attempts` tries: 1s, 2s, 4s, ... capped at 5 minutes. */
export const backoff = (attempts: number): number =>
  Math.min(BASE_DELAY * 2 ** Math.max(0, attempts - 1), MAX_DELAY);

/** The job after one try ended with `outcome` at `now`. */
export const settle = (job: Stored, outcome: Outcome, now: number): Stored => {
  const attempts = job.attempts + 1;
  const status = outcome.status;
  const kind = classify(status);
  const error =
    outcome.status === null
      ? outcome.error
      : kind === 'sent'
        ? null
        : `HTTP ${outcome.status}`;
  if (kind === 'sent') {
    return { ...job, state: 'sent', attempts, status, error, sentAt: now };
  }
  if (kind === 'retry' && attempts < MAX_ATTEMPTS) {
    return {
      ...job,
      state: 'pending',
      attempts,
      status,
      error,
      nextAt: now + backoff(attempts),
    };
  }
  return { ...job, state: 'failed', attempts, status, error };
};

/** The public job, without the outbox's own bookkeeping. */
export const toJob = (stored: Stored): Job => {
  const { nextAt, ...job } = stored;
  void nextAt;
  return job;
};
