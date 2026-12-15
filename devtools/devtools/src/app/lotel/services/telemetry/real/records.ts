import { Context, Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import { Replica, Sync } from '@kestack/replica-toolkit';
import { stdEntity, stdRow } from '@kestack/replica-toolkit/std-toolkit';
import type { StdRow } from '@kestack/replica-toolkit/std-toolkit';
import type { Entity } from '@kestack/std-toolkit/core';
import {
  LogEntitySchema,
  SpanEntitySchema,
  TelemetryRpc,
  type UpdateCursor,
} from '../../../server/rpc/telemetry/contract/index.js';

const PAGE_SIZE = 20;

export class TelemetryClient extends Context.Service<
  TelemetryClient,
  RpcClient.FromGroup<typeof TelemetryRpc, RpcClientError.RpcClientError>
>()('Lotel/service/Telemetry/client') {
  static readonly layer = Layer.effect(TelemetryClient)(
    RpcClient.make(TelemetryRpc),
  );
}

const newestFirst = <T extends object>(
  name: string,
  readPage: (
    client: TelemetryClient['Service'],
    query: { readonly _u: UpdateCursor; readonly limit: number },
  ) => Effect.Effect<{ readonly items: ReadonlyArray<Entity<T>> }, unknown>,
) => {
  const fetchPage = (_u: UpdateCursor) =>
    TelemetryClient.pipe(
      Effect.flatMap((client) => readPage(client, { _u, limit: PAGE_SIZE })),
      Effect.map(({ items }) => items.map(stdRow)),
      Effect.tapCause((cause) =>
        Effect.logError(`Lotel could not read ${name}`, cause),
      ),
    );
  return Sync.newToOld<StdRow<T>, TelemetryClient>({
    fetchOlder: ({ before }) => fetchPage({ '<': before?._u ?? null }),
    fetchNewer: ({ after }) => fetchPage({ '>': after?._u ?? null }),
    initialPages: Infinity,
    pollEvery: '1 second',
  });
};

export const RootGroup = Replica.root();

export const Spans = Replica.collection('spans', {
  ...stdEntity(SpanEntitySchema),
  gcTime: '10 seconds',
  sync: () => newestFirst('Spans', (client, query) => client.ListSpans(query)),
});

export const Logs = Replica.collection('logs', {
  ...stdEntity(LogEntitySchema),
  gcTime: '10 seconds',
  sync: () =>
    newestFirst('LogRecords', (client, query) => client.ListLogs(query)),
});
