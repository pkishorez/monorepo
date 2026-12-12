import type { Job } from '../../../contract/index.ts';

export interface Stored extends Job {
  readonly nextAt: number;
}

export type Outcome =
  | { readonly status: number }
  | { readonly status: null; readonly error: string };

export const MAX_ATTEMPTS = 10;
const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 5 * 60_000;

export const classify = (
  status: number | null,
): 'sent' | 'retry' | 'failed' => {
  if (status === null) return 'retry';
  if (status >= 200 && status < 300) return 'sent';
  if (status === 408 || status === 429 || status >= 500) return 'retry';
  return 'failed';
};

export const backoff = (attempts: number): number =>
  Math.min(BASE_DELAY_MS * 2 ** Math.max(0, attempts - 1), MAX_DELAY_MS);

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

export const toJob = (stored: Stored): Job => {
  const { nextAt, ...job } = stored;
  void nextAt;
  return job;
};
