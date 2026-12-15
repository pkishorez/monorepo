import { Effect, Layer, Queue, Stream } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { TELEMETRY_RPC_PATH } from '../../../server/rpc/telemetry/contract/index.js';
import {
  Telemetry,
  type Live,
  type OtelEvent,
  type OtelSpan,
} from '../contract/index.js';
import { attachLogs, transformLog, transformSpan } from './normalization.js';
import { Logs, RootGroup, Spans, TelemetryClient } from './records.js';

type RowsOf<C extends typeof Spans | typeof Logs> = ReturnType<
  C['Service']['at']
>;

const watch = (spans: RowsOf<typeof Spans>, logs: RowsOf<typeof Logs>) =>
  Stream.callback<Live>(
    (queue) =>
      Effect.gen(function* () {
        const spanRows = new Map<unknown, OtelSpan>();
        const logRows = new Map<
          unknown,
          { readonly span: string; readonly event: OtelEvent }
        >();

        const joinedRows = new WeakMap<
          OtelSpan,
          { readonly events: ReadonlyArray<OtelEvent>; readonly span: OtelSpan }
        >();
        const join = (span: OtelSpan, events: ReadonlyArray<OtelEvent>) => {
          const kept = joinedRows.get(span);
          if (
            kept &&
            kept.events.length === events.length &&
            kept.events.every((event, at) => event === events[at])
          )
            return kept.span;
          const joined = attachLogs(span, events);
          joinedRows.set(span, { events, span: joined });
          return joined;
        };

        const publish = () => {
          const logsBySpan = new Map<string, OtelEvent[]>();
          for (const { span, event } of logRows.values()) {
            const known = logsBySpan.get(span);
            if (known) known.push(event);
            else logsBySpan.set(span, [event]);
          }
          const joined = Array.from(spanRows.values(), (span) => {
            const own = logsBySpan.get(`${span.traceId}:${span.spanId}`);
            return own ? join(span, own) : span;
          });
          Queue.offerUnsafe(queue, { ready: spans.isReady(), spans: joined });
        };

        yield* Effect.acquireRelease(
          Effect.sync(() => {
            const spanChanges = spans.subscribeChanges(
              (changes) => {
                for (const change of changes) {
                  if (change.type === 'delete') spanRows.delete(change.key);
                  else spanRows.set(change.key, transformSpan(change.value));
                }
                publish();
              },
              { includeInitialState: true },
            );
            const logChanges = logs.subscribeChanges(
              (changes) => {
                for (const change of changes) {
                  const { traceId, spanId } = change.value;
                  if (change.type === 'delete' || !traceId || !spanId)
                    logRows.delete(change.key);
                  else
                    logRows.set(change.key, {
                      span: `${traceId}:${spanId}`,
                      event: transformLog(change.value),
                    });
                }
                publish();
              },
              { includeInitialState: true },
            );
            return () => {
              spanChanges.unsubscribe();
              logChanges.unsubscribe();
            };
          }),
          (stop) => Effect.sync(stop),
        );
        publish();
      }),
    { bufferSize: 1, strategy: 'sliding' },
  );

const make = Effect.gen(function* () {
  const client = yield* TelemetryClient;
  const storage = yield* ReplicaStorage;
  const spans = yield* Spans;
  const logs = yield* Logs;

  return Telemetry.of({
    live: Stream.suspend(() => watch(spans.at(), logs.at())),
    clear: Effect.gen(function* () {
      const { deleted } = yield* client.ClearTelemetry({});
      yield* RootGroup.effect
        .clear()
        .pipe(Effect.provideService(ReplicaStorage, storage), Effect.orDie);
      return deleted;
    }),
  });
});

export const telemetryLayer = (origin: string) =>
  Layer.effect(Telemetry)(make).pipe(
    Layer.provide(Layer.merge(Spans.layer, Logs.layer)),
    Layer.provide(Layer.merge(ReplicaMemory.layer(), TelemetryClient.layer)),
    Layer.provide(
      RpcClient.layerProtocolHttp({
        url: `${origin}${TELEMETRY_RPC_PATH}`,
      }).pipe(
        Layer.provide(RpcSerialization.layerNdjson),
        Layer.provide(FetchHttpClient.layer),
      ),
    ),
  );
