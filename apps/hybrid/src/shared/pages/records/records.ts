import { platform } from '@kestack/web-platform/capabilities';
import { Effect, Schema } from 'effect';

/*
 * What the pages keep of the two background services, as Schemas a
 * page's Model can hold: a download, an outbox job, a service's support,
 * and where the app runs. The services' own types are plain interfaces;
 * these are the same fields.
 */

export const DownloadRecord = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  title: Schema.String,
  state: Schema.Literals([
    'queued',
    'running',
    'paused',
    'done',
    'failed',
    'cancelled',
  ]),
  received: Schema.Number,
  total: Schema.NullOr(Schema.Number),
  error: Schema.NullOr(Schema.String),
});

export const JobRecord = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  method: Schema.Literals(['POST', 'PUT', 'PATCH', 'DELETE']),
  headers: Schema.Record(Schema.String, Schema.String),
  body: Schema.NullOr(Schema.String),
  state: Schema.Literals(['pending', 'sending', 'sent', 'failed']),
  attempts: Schema.Number,
  status: Schema.NullOr(Schema.Number),
  error: Schema.NullOr(Schema.String),
  createdAt: Schema.Number,
  sentAt: Schema.NullOr(Schema.Number),
});

export const SupportRecord = Schema.Struct({ background: Schema.Boolean });

/** Where the app runs: web, ios, android or desktop, and whether the PWA is installed. */
export const RuntimeRecord = Schema.Struct({
  platform: Schema.String,
  installed: Schema.Boolean,
});

export type DownloadRecord = typeof DownloadRecord.Type;
export type JobRecord = typeof JobRecord.Type;

/** Where the app runs now: read in the browser, never on the server. */
export const runtime = Effect.sync(() => ({
  platform: platform(),
  installed:
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as { readonly standalone?: boolean }).standalone === true,
}));

/** A list with `record` in place of the one of its id, or added first. */
export const upsert = <A extends { readonly id: string }>(
  list: ReadonlyArray<A>,
  record: A,
) =>
  list.some((each) => each.id === record.id)
    ? list.map((each) => (each.id === record.id ? record : each))
    : [record, ...list];

/** The size of a file the API Worker makes, from its URL. */
export const bytesOf = (url: string) =>
  Number(/\/files\/(\d+)/.exec(url)?.[1] ?? 0);

/** The hex SHA-256 of what `src` serves, and its length. */
export const digest = (src: string) =>
  Effect.tryPromise({
    try: async () => {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`${response.status} reading the file`);
      const body = await response.arrayBuffer();
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
      return {
        bytes: body.byteLength,
        sha256: Array.from(hash, (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join(''),
      };
    },
    catch: (error) => (error instanceof Error ? error.message : String(error)),
  });

/** A fresh id: unique enough for a download, a job or a run. */
export const freshId = (prefix: string) =>
  Effect.sync(() => `${prefix}-${crypto.randomUUID().slice(0, 8)}`);
