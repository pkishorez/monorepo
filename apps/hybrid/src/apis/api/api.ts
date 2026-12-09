import { Context, Data, Effect, Layer } from 'effect';
import type { Receipt } from './outbox/index.ts';
import type { Report } from './reports/index.ts';

/*
 * The API Worker as the browser calls it. Its URL is the site's
 * `VITE_API_URL`, which Alchemy sets and Vite inlines. The file and sync
 * URLs are handed to the background services, which call them themselves,
 * from a service worker or a native app; the rest are calls the pages
 * make, each failing with ApiError when the Worker cannot be reached or
 * answers anything but 2xx.
 */

export class ApiError extends Data.TaggedError('ApiError')<{
  readonly message: string;
}> {}

const base = () => import.meta.env.VITE_API_URL.replace(/\/$/, '');

const call = <A>(path: string, init?: RequestInit) =>
  Effect.tryPromise({
    try: async () => {
      const response = await fetch(`${base()}${path}`, init);
      if (!response.ok)
        throw new Error(`${response.status} ${await response.text()}`);
      return (await response.json()) as A;
    },
    catch: (error) =>
      new ApiError({
        message: error instanceof Error ? error.message : String(error),
      }),
  });

/** The API Worker's `/whoami` page, which says who its cookie belongs to. */
export const whoamiUrl = () => `${base()}/whoami`;

const make = () => ({
  /** A made-up file of `bytes`, sent at `kbps` kilobits a second if set. */
  file: (bytes: number, kbps: number | null = null) =>
    `${base()}/files/${bytes}${kbps === null ? '' : `?kbps=${kbps}`}`,
  /** The SHA-256 the Worker works out for a file of `bytes`, as hex. */
  sha256: (bytes: number) =>
    Effect.map(
      call<{ readonly sha256: string }>(`/files/${bytes}/sha256`),
      ({ sha256 }) => sha256,
    ),
  /** Where an outbox job is sent: refused with `status` for its first `fail` tries. */
  sync: (fail: number, status: 503 | 400) =>
    `${base()}/sync${fail === 0 ? '' : `?fail=${fail}&status=${status}`}`,
  /** Every key the sync endpoint received, the latest first. */
  received: Effect.map(
    call<{ readonly received: ReadonlyArray<Receipt> }>('/sync'),
    ({ received }) => received,
  ),
  /** Forgets every key the sync endpoint received. */
  reset: Effect.asVoid(call('/sync', { method: 'DELETE' })),
  /** Keeps a self-test run. */
  report: (report: Omit<Report, 'at'>) =>
    Effect.asVoid(
      call('/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(report),
      }),
    ),
});

export class Api extends Context.Service<Api, ReturnType<typeof make>>()(
  'hybrid/Api',
) {
  static readonly layer = Layer.sync(Api, make);
}
