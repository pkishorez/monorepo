import { Effect, Layer, Queue, Stream, SubscriptionRef } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import { Replicas, Store } from '@kestack/std-toolkit/replica';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { TELEMETRY_RPC_PATH } from '../../../server/rpc/telemetry/contract/index.js';
import {
  Telemetry,
  type Live,
  type OtelEvent,
  type OtelSpan,
} from '../contract/index.js';
import { attachLogs, transformLog, transformSpan } from './normalization.js';
import { Records, TelemetryClient } from './records.js';

const watch = ({ spans, logs }: ReturnType<typeof Records.at>) =>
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
            const stopReady = spans.onFirstReady(publish);
            return () => {
              spanChanges.unsubscribe();
              logChanges.unsubscribe();
              stopReady();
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
  const store = yield* Store;
  yield* Records;
  const clears = yield* SubscriptionRef.make(0);

  return Telemetry.of({
    live: SubscriptionRef.changes(clears).pipe(
      Stream.switchMap((cleared) => watch(Records.at(cleared))),
    ),
    clear: Effect.gen(function* () {
      const { deleted } = yield* client.ClearTelemetry({});
      const before = yield* SubscriptionRef.get(clears);
      yield* SubscriptionRef.set(clears, before + 1);
      yield* store.remove(Records, before).pipe(Effect.ignore);
      return deleted;
    }),
  });
});

export const telemetryLayer = (origin: string) =>
  Layer.effect(Telemetry)(make).pipe(
    Layer.provide(Replicas.layer([Records])),
    Layer.provide(Layer.merge(MemoryStore.make(), TelemetryClient.layer)),
    Layer.provide(
      RpcClient.layerProtocolHttp({
        url: `${origin}${TELEMETRY_RPC_PATH}`,
      }).pipe(
        Layer.provide(RpcSerialization.layerNdjson),
        Layer.provide(FetchHttpClient.layer),
      ),
    ),
  );
