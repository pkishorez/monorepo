import type { Context, Effect } from 'effect';
import type { HttpServerRequest, HttpServerResponse } from 'effect/http';

/** A value worked out once per connection and given to every handler. */
export interface ConnectionSlot<A> {
  /**
   * Your own `Context.Reference`, whose `defaultValue` is used when there is no
   * value.
   */
  readonly tag: Context.Reference<A>;
  /**
   * Runs before the WebSocket upgrade.
   *
   * Failing with an `HttpServerResponse` rejects the connection and returns
   * that response instead of a 101.
   */
  readonly initial: (
    request: HttpServerRequest.HttpServerRequest,
  ) => Effect.Effect<A, HttpServerResponse.HttpServerResponse>;
  /**
   * Whether the connection may go on: null for yes, else how to close it.
   *
   * Asked before a stream sends anything and after each call is answered, so a
   * value that stopped being true ends the socket, with no timer. The client
   * connects again by itself.
   */
  readonly keep?:
    | ((value: A) => Effect.Effect<ConnectionEnd | null>)
    | undefined;
}

/** How a server ends a connection: the socket's close code and reason. */
export interface ConnectionEnd {
  readonly code: number;
  readonly reason: string;
}
