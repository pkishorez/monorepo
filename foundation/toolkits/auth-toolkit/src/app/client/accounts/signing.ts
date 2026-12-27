import { onExit } from '@kestack/rpc-toolkit/rpc';
import { Effect, Exit, Layer, Option, Predicate } from 'effect';
import {
  FetchHttpClient,
  Headers,
  HttpClientRequest,
  HttpClientResponse,
} from 'effect/http';
import {
  httpMiddleware,
  rpcMiddleware,
  type Signature,
  type Signing,
  type Unauthenticated,
} from '../../guard/index.js';

const statusOf = { AccountChanged: 409, Unauthenticated: 401 } as const;

export interface SigningOptions {
  readonly signature: Signature<never>;
  readonly refused: keyof typeof statusOf;
  readonly recheck: Effect.Effect<unknown, unknown>;
  readonly cookie?: boolean;
}

const withCookie = <A, E, R>(send: Effect.Effect<A, E, R>) =>
  Effect.flatMap(Effect.serviceOption(FetchHttpClient.RequestInit), (init) =>
    Effect.provideService(send, FetchHttpClient.RequestInit, {
      ...Option.getOrUndefined(init),
      credentials: 'include',
    }),
  );

const unsignedAnswer = (
  request: HttpClientRequest.HttpClientRequest,
  { reason }: Unauthenticated,
) =>
  HttpClientResponse.fromWeb(
    request,
    Response.json({ _tag: 'Unauthenticated', reason }, { status: 401 }),
  );

export const signing = ({
  signature,
  refused,
  recheck,
  cookie = false,
}: SigningOptions): Layer.Layer<Signing> =>
  Layer.unwrap(
    Effect.gen(function* () {
      const context = yield* Effect.context<never>();
      const signed = Effect.provideContext(signature, context);
      const check = Effect.ignore(Effect.provideContext(recheck, context));
      const send = cookie
        ? withCookie
        : <A, E, R>(effect: Effect.Effect<A, E, R>) => effect;

      const isRefused = (exit: Exit.Exit<unknown, unknown>) => {
        const error = Exit.findErrorOption(exit);
        return Option.isSome(error) && Predicate.isTagged(error.value, refused);
      };

      return Layer.mergeAll(
        rpcMiddleware.client(({ request, next }) =>
          Effect.flatMap(signed, (headers) =>
            send(
              next({
                ...request,
                headers: Headers.setAll(request.headers, headers),
              }),
            ).pipe(onExit((exit) => (isRefused(exit) ? check : Effect.void))),
          ),
        ),
        httpMiddleware.client(({ request, next }) =>
          Effect.matchEffect(signed, {
            onFailure: (refusal) =>
              Effect.succeed(unsignedAnswer(request, refusal)),
            onSuccess: (headers) =>
              send(next(HttpClientRequest.setHeaders(request, headers))),
          }).pipe(
            Effect.tap((response) =>
              response.status === statusOf[refused] ? check : Effect.void,
            ),
          ),
        ),
      );
    }),
  );

/** The client half for a program whose guarded calls another one signs and sends: each leaves as it is. */
export const signedElsewhere: Layer.Layer<Signing> = Layer.mergeAll(
  rpcMiddleware.client(({ request, next }) => next(request)),
  httpMiddleware.client(({ request, next }) => next(request)),
);
