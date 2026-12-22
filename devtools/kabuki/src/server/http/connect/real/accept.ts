import {
  Cause,
  Clock,
  Deferred,
  Effect,
  Exit,
  Option,
  Schedule,
  Stream,
} from 'effect';
import {
  HttpRouter,
  HttpServerError,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { Socket } from 'effect/socket';
import {
  CONNECT_PATH,
  DEVTOOLS_PATH,
  ServedRpcs,
  dialedOf,
  isSameToken,
  serialization,
  tokenAsked,
  versionRefusal,
} from '../../../rpc/contract/index.ts';
import type { Refusal, TabClient } from '../../../rpc/contract/index.ts';
import { KabukiSessions } from '../../../services/kabuki-sessions/contract/index.ts';
import { mayDial } from './origin.ts';

const clientOver = (socket: Socket.Socket) =>
  Effect.gen(function* () {
    const closed = yield* Deferred.make<void>();
    const protocol = yield* RpcClient.makeProtocolSocket({
      retryTransientErrors: false,
      retryPolicy: Schedule.recurs(0),
    }).pipe(
      Effect.provideService(Socket.Socket, socket),
      Effect.provideService(RpcClient.ConnectionHooks, {
        onConnect: Effect.void,
        onDisconnect: Deferred.succeed(closed, undefined),
      }),
      Effect.provide(serialization),
    );
    const client = yield* RpcClient.make(ServedRpcs).pipe(
      Effect.provideService(RpcClient.Protocol, protocol),
    );
    return { client, closed: Deferred.await(closed) };
  });

const goingDown = (exit: Exit.Exit<unknown, unknown>) =>
  Exit.isFailure(exit) &&
  Exit.hasInterrupts(exit) &&
  !exit.cause.reasons.some(
    (reason) =>
      Cause.isInterruptReason(reason) &&
      reason.annotations.has(HttpServerError.ClientAbort.key),
  );

export interface AcceptOptions {
  readonly addressOf?: (name: string) => string;
  readonly token?: string;
  readonly evaluate?: boolean;
  readonly pageOrigins?: ReadonlyArray<string>;
}

const EVALUATE_OFF = {
  error: {
    message: 'This DevTools Server runs no code in pages (--no-evaluate).',
  },
};

const withoutEvaluate = (client: TabClient): TabClient => ({
  ...client,
  evaluate: (() => Effect.succeed(EVALUATE_OFF)) as TabClient['evaluate'],
});

const TOLD = '1 second';

const refusedEntry = (
  request: HttpServerRequest.HttpServerRequest,
  token: string | undefined,
  pageOrigins: ReadonlyArray<string>,
): string | null => {
  if (token !== undefined)
    return isSameToken(
      tokenAsked(request.url, request.headers.authorization),
      token,
    )
      ? null
      : 'Wrong or missing token.';
  const origin = request.headers.origin;
  return mayDial({
    origin,
    address: Option.getOrUndefined(request.remoteAddress),
    allowed: pageOrigins,
  })
    ? null
    : `A page from ${origin ?? 'another machine'} may not dial this DevTools: start it with --origin ${origin ?? '<origin>'}.`;
};

export const accept = ({
  addressOf,
  token,
  evaluate = true,
  pageOrigins = [],
}: AcceptOptions) =>
  HttpRouter.use((router) =>
    Effect.gen(function* () {
      const sessions = yield* KabukiSessions;
      const connecting = Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        const refusedWhy = refusedEntry(request, token, pageOrigins);
        if (refusedWhy !== null)
          return HttpServerResponse.text(refusedWhy, { status: 403 });
        const { takeOver, protocol, ...asked } = dialedOf(request.url);
        const socket = yield* request.upgrade;
        const over = yield* clientOver(socket);
        const { closed } = over;
        const client = evaluate ? over.client : withoutEvaluate(over.client);
        const line = {
          ...asked,
          id: crypto.randomUUID(),
          origin: request.headers.origin ?? null,
          connectedAt: yield* Clock.currentTimeMillis,
          client,
        };
        const refused = (why: Refusal) =>
          Effect.ignore(client.refused({ why }).pipe(Effect.timeout(TOLD)));
        const mismatch = versionRefusal(protocol);
        if (mismatch !== null) {
          yield* refused(mismatch);
          return HttpServerResponse.empty();
        }
        const dialed = yield* sessions.dial(line, takeOver);
        if (dialed === 'Taken') yield* refused('Taken');
        if (dialed !== 'Connected') return HttpServerResponse.empty();
        yield* Effect.addFinalizer((exit) =>
          goingDown(exit) ? Effect.void : sessions.drop(line),
        );
        yield* client
          .held(addressOf ? { devtools: addressOf(line.name) } : {})
          .pipe(Effect.ignore, Effect.forkChild);
        yield* client.page().pipe(
          Stream.runForEach((url) => sessions.move(line, url)),
          Effect.ignore,
          Effect.forkChild,
        );
        const ended = yield* Effect.raceFirst(
          Effect.as(closed, 'Closed' as const),
          sessions.waitEnd(line),
        );
        if (ended === 'TakenOver') yield* refused('TakenOver');
        return HttpServerResponse.empty();
      }).pipe(
        Effect.catchTag('HttpServerError', () =>
          Effect.succeed(
            HttpServerResponse.text('A Kabuki Session dials a WebSocket.', {
              status: 426,
            }),
          ),
        ),
      );
      yield* router.add('GET', CONNECT_PATH, connecting);
      yield* router.add('GET', `${DEVTOOLS_PATH}${CONNECT_PATH}`, connecting);
    }),
  );
