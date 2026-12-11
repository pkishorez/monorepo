import {
  Context,
  Effect,
  Layer,
  Option,
  Schedule,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import {
  DoorComputer,
  DoorSession,
  RESTART_PATH,
  SESSION_PATH,
} from '@kestack/connect-protocol/forward';

export const Computer = DoorComputer;
export type Computer = typeof Computer.Type;

export const Session = DoorSession;
export type Session = typeof Session.Type;

export interface TransportService {
  readonly session: Stream.Stream<Session>;
  readonly trouble?: Stream.Stream<string | null>;
  readonly protocol: (computer: string) => Layer.Layer<RpcClient.Protocol>;
  readonly reload: (computer: string) => Effect.Effect<void, string>;
}

export class Transport extends Context.Service<Transport, TransportService>()(
  '@kestack/connect-plugin/Transport',
) {}

export const COMPUTERS_PATH = '/computers';

const ASK_AGAIN = '15 seconds';

const WATCH_EVERY = '1 second';

const WATCH_TIMES = 20;

const here = (path: string) =>
  new URL(path, globalThis.location?.href ?? 'http://localhost/').href;

const sameOrigin = (path: string) =>
  RpcClient.layerProtocolHttp({ url: here(path) }).pipe(
    Layer.provide([
      FetchHttpClient.layer,
      RpcSerialization.layerNdjson,
      Layer.succeed(FetchHttpClient.RequestInit, { credentials: 'include' }),
    ]),
  );

const askSession = Effect.tryPromise({
  try: () =>
    fetch(here(SESSION_PATH), {
      credentials: 'include',
      cache: 'no-store',
    }).then((answer) =>
      answer.ok
        ? answer.json()
        : Promise.reject(new Error(`the door answered ${answer.status}`)),
    ),
  catch: (cause) => (cause instanceof Error ? cause.message : String(cause)),
}).pipe(
  Effect.flatMap((answer) =>
    Effect.mapError(
      Schema.decodeUnknownEffect(Session)(answer),
      (error) => `its answer did not read: ${error.message.slice(0, 160)}`,
    ),
  ),
);

const Refusal = Schema.fromJsonString(Schema.Struct({ why: Schema.String }));

const whyOf = (text: string, status: number) =>
  Option.match(Schema.decodeUnknownOption(Refusal)(text), {
    onNone: () => `The door answered ${status}.`,
    onSome: ({ why }) => why,
  });

const askRestart = (computer: string) =>
  Effect.tryPromise({
    try: async () => {
      const answer = await fetch(
        here(`/c/${encodeURIComponent(computer)}${RESTART_PATH}`),
        { method: 'POST', credentials: 'include' },
      );
      return answer.ok ? null : whyOf(await answer.text(), answer.status);
    },
    catch: () => 'Connect did not answer.',
  }).pipe(
    Effect.flatMap((why) => (why === null ? Effect.void : Effect.fail(why))),
  );

const sameSession = (a: Session, b: Session) =>
  JSON.stringify(a) === JSON.stringify(b);

const freshFrom = (
  ref: SubscriptionRef.SubscriptionRef<Option.Option<Session>>,
) =>
  SubscriptionRef.changes(ref).pipe(
    Stream.filter(Option.isSome),
    Stream.map((found) => found.value),
    Stream.changesWith(sameSession),
  );

const real: Layer.Layer<Transport> = Layer.effect(
  Transport,
  Effect.gen(function* () {
    const last = yield* SubscriptionRef.make(Option.none<Session>());
    const trouble = yield* SubscriptionRef.make<string | null>(null);
    const scope = yield* Effect.scope;
    const ask = Effect.matchEffect(askSession, {
      onFailure: (why) => SubscriptionRef.set(trouble, why),
      onSuccess: (found) =>
        Effect.andThen(
          SubscriptionRef.set(trouble, null),
          SubscriptionRef.set(last, Option.some(found)),
        ),
    });
    const askSoon = Effect.andThen(Effect.sleep(WATCH_EVERY), ask);
    yield* Effect.forkScoped(Effect.repeat(ask, Schedule.spaced(ASK_AGAIN)));
    return {
      session: freshFrom(last),
      trouble: SubscriptionRef.changes(trouble),
      protocol: (computer) =>
        sameOrigin(`/c/${encodeURIComponent(computer)}/rpc`),
      reload: (computer) =>
        askRestart(computer).pipe(
          Effect.andThen(askSoon),
          Effect.andThen(
            Effect.forkIn(
              Effect.repeat(askSoon, Schedule.recurs(WATCH_TIMES)),
              scope,
            ),
          ),
          Effect.asVoid,
        ),
    };
  }),
);

type Given<A> =
  | ReadonlyArray<A>
  | SubscriptionRef.SubscriptionRef<ReadonlyArray<A>>;

export type FakeOptions = {
  readonly protocol: (computer: string) => Layer.Layer<RpcClient.Protocol>;
  readonly reload?: TransportService['reload'];
} & (
  | {
      readonly account?: string;
      readonly computers: Given<Computer>;
    }
  | {
      readonly session: Stream.Stream<Session>;
    }
);

const sessionOf = (options: FakeOptions): Stream.Stream<Session> => {
  if ('session' in options) return options.session;
  const account = options.account ?? 'test';
  const computers = options.computers;
  return SubscriptionRef.isSubscriptionRef(computers)
    ? SubscriptionRef.changes(
        computers as SubscriptionRef.SubscriptionRef<ReadonlyArray<Computer>>,
      ).pipe(Stream.map((list) => ({ account, computers: list })))
    : Stream.concat(
        Stream.make({
          account,
          computers: computers as ReadonlyArray<Computer>,
        }),
        Stream.never,
      );
};

const fake = (options: FakeOptions): Layer.Layer<Transport> =>
  Layer.succeed(Transport, {
    session: sessionOf(options),
    protocol: options.protocol,
    reload: options.reload ?? (() => Effect.void),
  });

export const Transports = { real, fake } as const;
