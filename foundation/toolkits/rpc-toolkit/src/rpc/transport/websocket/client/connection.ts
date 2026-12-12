import { Data, Effect, Stream, SubscriptionRef } from 'effect';
import type { RpcClient } from 'effect/rpc';

/**
 * Whether the client is connected.
 *
 * `connecting` means it never reached the server yet, and `reconnecting` that
 * it was connected before and is not now. No status says it gave up.
 */
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting';

type InternalConnectionStatus =
  | { readonly _tag: 'Connecting'; readonly generation: 0 }
  | { readonly _tag: 'Connected'; readonly generation: number }
  | { readonly _tag: 'Reconnecting'; readonly generation: number };

class SubscriptionEnded
  extends /*#__PURE__*/ Data.TaggedError('SubscriptionEnded') {}

export interface RpcConnectionService {
  readonly connectionStatus: Stream.Stream<ConnectionStatus>;
  readonly keepSubscribed: <A, E, R>(
    subscribe: () => Stream.Stream<A, E, R>,
  ) => Stream.Stream<A, E, R>;
  readonly hooks: RpcClient.ConnectionHooks['Service'];
}

export const makeRpcConnection = /*#__PURE__*/ Effect.gen(function* () {
  const state = yield* SubscriptionRef.make<InternalConnectionStatus>({
    _tag: 'Connecting',
    generation: 0,
  });

  const changes = SubscriptionRef.changes(state);
  const connectionStatus = changes.pipe(
    Stream.map((status): ConnectionStatus => {
      switch (status._tag) {
        case 'Connecting':
          return 'connecting';
        case 'Connected':
          return 'connected';
        case 'Reconnecting':
          return 'reconnecting';
      }
    }),
    Stream.changes,
  );

  const keepSubscribed: RpcConnectionService['keepSubscribed'] = (subscribe) =>
    changes.pipe(
      Stream.switchMap((status) =>
        status._tag === 'Connected'
          ? subscribe().pipe(
              Stream.concat(Stream.fail(new SubscriptionEnded())),
            )
          : Stream.never,
      ),
      Stream.catchTag('SubscriptionEnded', () => Stream.empty),
    );

  const hooks: RpcConnectionService['hooks'] = {
    onConnect: SubscriptionRef.update(
      state,
      (status): InternalConnectionStatus => ({
        _tag: 'Connected',
        generation: status.generation + 1,
      }),
    ),
    onDisconnect: SubscriptionRef.update(
      state,
      (status): InternalConnectionStatus =>
        status._tag === 'Connecting'
          ? status
          : { _tag: 'Reconnecting', generation: status.generation },
    ),
  };

  return {
    connectionStatus,
    keepSubscribed,
    hooks,
  } satisfies RpcConnectionService;
});
