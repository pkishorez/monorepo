import type * as cf from '@cloudflare/workers-types';
import type { Effect } from 'effect';
import type { HttpServerResponse } from 'effect/http';

/**
 * The slice of a hibernation-capable WebSocket wrapper this package needs.
 *
 * Structural on purpose: `@alchemy.run/cloudflare`'s `WebSocket` already satisfies
 * it, and `fromDurableObjectState` builds one from raw workerd.
 */
export interface HibernatingSocket {
  readonly ws: cf.WebSocket;
  close(code: number, reason: string): Effect.Effect<void>;
  serializeAttachment<T>(value: T): void;
  deserializeAttachment<T>(): T | null;
}

/**
 * The slice of a Durable Object's state this package needs. `R` is whatever
 * context the host's effects require — `never` for raw workerd,
 * `RuntimeContext` for alchemy.
 */
export interface HibernationState<R = never> {
  getWebSockets(
    tag?: string,
  ): Effect.Effect<ReadonlyArray<HibernatingSocket>, never, R>;
  setWebSocketAutoResponse(
    pair?: cf.WebSocketRequestResponsePair,
  ): Effect.Effect<void, never, R>;
}

/** Performs the 101 upgrade and hands back the server half of the pair. */
export type Upgrade<R = never> = () => Effect.Effect<
  readonly [HttpServerResponse.HttpServerResponse, HibernatingSocket],
  never,
  R
>;
