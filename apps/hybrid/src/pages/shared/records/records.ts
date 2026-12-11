import { Platform, platform } from '@kestack/web-platform/plugins';
import { Effect, Schema } from 'effect';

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

export const SupportShown = Schema.Struct({
  level: Schema.Literals(['ready', 'limited', 'permission', 'unavailable']),
  variant: Schema.String,
  detail: Schema.String,
});
export type SupportShown = typeof SupportShown.Type;

export const backgroundShown = (
  support:
    | { readonly _tag: 'Background'; readonly via: string }
    | { readonly _tag: 'WhileOpen'; readonly reason: string },
): SupportShown =>
  support._tag === 'Background'
    ? { level: 'ready', variant: support._tag, detail: support.via }
    : { level: 'limited', variant: support._tag, detail: support.reason };

export const RuntimeRecord = Schema.Struct({
  platform: Platform,
  installed: Schema.Boolean,
});

export type DownloadRecord = typeof DownloadRecord.Type;
export type JobRecord = typeof JobRecord.Type;

export const runtime = Effect.sync(() => ({
  platform: platform(),
  installed:
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as { readonly standalone?: boolean }).standalone === true,
}));

export const upsert = <A extends { readonly id: string }>(
  list: ReadonlyArray<A>,
  record: A,
) =>
  list.some((each) => each.id === record.id)
    ? list.map((each) => (each.id === record.id ? record : each))
    : [record, ...list];

export const bytesOf = (url: string) =>
  Number(/\/files\/(\d+)/.exec(url)?.[1] ?? 0);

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

export const freshId = (prefix: string) =>
  Effect.sync(() => `${prefix}-${crypto.randomUUID().slice(0, 8)}`);
