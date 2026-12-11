import { Context, Duration, Effect, Layer, Schedule, Schema } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import type { Entity } from '@kestack/std-toolkit/core';
import { findOutdatedVersion } from '@kestack/std-toolkit/eschema';
import { newToOld, Replica, type Wire } from '@kestack/std-toolkit/replica';
import {
  LogEntitySchema,
  SpanEntitySchema,
  TelemetryRpc,
  type UpdateCursor,
} from '../../../server/rpc/telemetry/contract/index.js';

const PAGE_SIZE = 20;

const reconnecting = Schedule.exponential('1 second').pipe(
  Schedule.modifyDelay(({ output }) =>
    Effect.succeed(Duration.min(output, Duration.seconds(30))),
  ),
);

export class TelemetryClient extends Context.Service<
  TelemetryClient,
  RpcClient.FromGroup<typeof TelemetryRpc, RpcClientError.RpcClientError>
>()('Lotel/service/Telemetry/client') {
  static readonly layer = Layer.effect(TelemetryClient)(
    RpcClient.make(TelemetryRpc),
  );
}

type ReadPage<V> = (
  client: TelemetryClient['Service'],
  query: { readonly _u: UpdateCursor; readonly limit: number },
) => Effect.Effect<{ readonly items: ReadonlyArray<Entity<V>> }, unknown>;

const newestFirst = <
  S extends typeof SpanEntitySchema | typeof LogEntitySchema,
>(
  schema: S,
  readPage: ReadPage<S['Type']>,
) => {
  const encode = Schema.encodeEffect(schema.entity);
  const fetchPage = (_u: UpdateCursor) =>
    TelemetryClient.pipe(
      Effect.flatMap((client) => readPage(client, { _u, limit: PAGE_SIZE })),
      Effect.flatMap(({ items }) =>
        Effect.forEach(items, (entity) => encode(entity as never)),
      ),
      Effect.sandbox,
      Effect.tapError((cause) =>
        Effect.logError(`Lotel could not read ${schema.name}s`, cause),
      ),
      Effect.retry({
        while: (cause) => findOutdatedVersion(cause) === undefined,
        schedule: reconnecting,
      }),
    ) as Effect.Effect<ReadonlyArray<Wire>, unknown, TelemetryClient>;
  return newToOld({
    fetchOlder: ({ before }) => fetchPage({ '<': before?.meta._u ?? null }),
    fetch: ({ after }) => fetchPage({ '>': after?.meta._u ?? null }),
    pollEvery: '1 second',
  });
};

export const Records = Replica.make('lotel-telemetry', {
  key: Schema.FiniteFromString,
  gcTime: '10 seconds',
  collections: {
    spans: {
      schema: SpanEntitySchema,
      sync: newestFirst(SpanEntitySchema, (client, query) =>
        client.ListSpans(query),
      ),
    },
    logs: {
      schema: LogEntitySchema,
      sync: newestFirst(LogEntitySchema, (client, query) =>
        client.ListLogs(query),
      ),
    },
  },
});
