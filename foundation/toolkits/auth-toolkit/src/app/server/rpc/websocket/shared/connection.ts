import type { ConnectionEnd } from '@kestack/rpc-toolkit/rpc/websocket/long-running';
import { Clock, Context, Effect, Schema, Semaphore } from 'effect';
import type { HttpServerRequest } from 'effect/http';

import type { Guard, Resolution } from '../../../contract/index.js';
import { credentialOf, identify } from '../../../guard-layer/index.js';

/**
 * Close code for a socket whose person signed out or changed; the client opens
 * a new one, which carries the browser's cookie of that moment.
 */
export const SIGN_IN_CHANGED = 4001;

const RECHECK_AFTER_MS = 5 * 60 * 1000;

const KEPT = ['cookie', 'origin', 'sec-fetch-site'];

export const Opening = Schema.Record(Schema.String, Schema.String);
export type Opening = typeof Opening.Type;

export const CurrentOpening = /*#__PURE__*/ Context.Reference<Opening>(
  '@kestack/auth-toolkit/server/rpc/websocket/Opening',
  { defaultValue: () => ({}) },
);

export const openingOf = ({
  headers,
}: HttpServerRequest.HttpServerRequest): Opening =>
  Object.fromEntries(
    KEPT.flatMap((name) => {
      const value = headers[name];
      return value === undefined ||
        (name === 'cookie' && headers['authorization'] !== undefined)
        ? []
        : [[name, value]];
    }),
  );

interface Seen {
  readonly request: Request;
  readonly resolved: Resolution;
  readonly until: number;
}

interface Socket {
  readonly turn: Semaphore.Semaphore;
  readonly seen: Map<string, Seen>;
  refused: boolean;
}

const END: ConnectionEnd = {
  code: SIGN_IN_CHANGED,
  reason: 'The sign-in changed',
};

export const openSockets = (guard: Guard) => {
  const sockets = new WeakMap<Opening, Socket>();

  const socketOf = (opening: Opening): Socket => {
    const known = sockets.get(opening);
    if (known !== undefined) return known;
    const created: Socket = {
      turn: Semaphore.makeUnsafe(1),
      seen: new Map(),
      refused: false,
    };
    sockets.set(opening, created);
    return created;
  };

  const ask = (
    socket: Socket,
    request: Request,
    attributes: Readonly<Record<string, unknown>>,
  ) =>
    Effect.gen(function* () {
      const credential = credentialOf(request);
      const at = yield* Clock.currentTimeMillis;
      const seen = socket.seen.get(credential);
      if (seen !== undefined && at < seen.until) return seen.resolved;
      const resolved = yield* identify(guard, request, attributes);
      if (resolved !== null) {
        const until = Math.min(
          at + RECHECK_AFTER_MS,
          resolved.expiresAt ?? Infinity,
        );
        socket.seen.set(credential, { request, resolved, until });
      } else if (seen !== undefined) {
        socket.refused = true;
      }
      return resolved;
    }).pipe(socket.turn.withPermits(1));

  return {
    identify: (
      opening: Opening,
      request: Request,
      attributes: Readonly<Record<string, unknown>>,
    ) => ask(socketOf(opening), request, attributes),

    refuse: (opening: Opening) =>
      Effect.sync(() => {
        socketOf(opening).refused = true;
      }),

    keep: (opening: Opening): Effect.Effect<ConnectionEnd | null> =>
      Effect.gen(function* () {
        const socket = socketOf(opening);
        if (socket.refused) return END;
        for (const { request } of Array.from(socket.seen.values())) {
          const resolved = yield* ask(socket, request, {
            'auth.recheck': true,
          });
          if (resolved === null) return END;
        }
        return null;
      }).pipe(Effect.catch(() => Effect.succeed(END))),
  };
};
