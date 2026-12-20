import { Context, Data, Effect, Layer } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { HttpApiClient } from 'effect/http-api';
import { MeApi } from './me/contract.ts';
import type { Receipt } from './outbox/index.ts';
import type { Report } from './reports/index.ts';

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

const made = Effect.map(
  Effect.suspend(() => HttpApiClient.make(MeApi, { baseUrl: base() })),
  (client) => ({
    me: client.me.whoami().pipe(
      Effect.catchTag('Unauthenticated', () => Effect.succeed(null)),
      Effect.mapError(
        (error) =>
          new ApiError({
            message:
              'message' in error && typeof error.message === 'string'
                ? error.message
                : String(error),
          }),
      ),
    ),
    ...make(),
  }),
);

const make = () => ({
  file: (bytes: number, kbps: number | null = null) =>
    `${base()}/files/${bytes}${kbps === null ? '' : `?kbps=${kbps}`}`,
  sha256: (bytes: number) =>
    Effect.map(
      call<{ readonly sha256: string }>(`/files/${bytes}/sha256`),
      ({ sha256 }) => sha256,
    ),
  sync: (fail: number, status: 503 | 400) =>
    `${base()}/sync${fail === 0 ? '' : `?fail=${fail}&status=${status}`}`,
  received: Effect.map(
    call<{ readonly received: ReadonlyArray<Receipt> }>('/sync'),
    ({ received }) => received,
  ),
  reset: Effect.asVoid(call('/sync', { method: 'DELETE' })),
  report: (report: Omit<Report, 'at'>) =>
    Effect.asVoid(
      call('/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(report),
      }),
    ),
});

export class Api extends Context.Service<Api, Effect.Success<typeof made>>()(
  'hybrid/Api',
) {
  static readonly layer = Layer.effect(Api, made).pipe(
    Layer.provide(FetchHttpClient.layer),
  );
}
