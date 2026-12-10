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
  SESSION_PATH,
} from '@kestack/connect-protocol/forward';

export const Computer = DoorComputer;
export type Computer = typeof Computer.Type;

export const Session = DoorSession;
export type Session = typeof Session.Type;

export interface Kept {
  readonly read: (key: string) => Effect.Effect<string | null>;
  readonly write: (key: string, text: string) => Effect.Effect<void>;
}

export interface TransportService {
  readonly session: Stream.Stream<Session>;
  readonly protocol: (computer: string) => Layer.Layer<RpcClient.Protocol>;
  readonly kept: Kept;
}

export class Transport extends Context.Service<Transport, TransportService>()(
  '@kestack/connect-plugin/Transport',
) {}

export const COMPUTERS_PATH = '/computers';

const ASK_AGAIN = '15 seconds';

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

const askSession = Effect.tryPromise(() =>
  fetch(here(SESSION_PATH), {
    credentials: 'include',
    cache: 'no-store',
  }).then((answer) =>
    answer.ok ? answer.json() : Promise.reject(new Error(`${answer.status}`)),
  ),
).pipe(Effect.flatMap(Schema.decodeUnknownEffect(Session)));

export const inMemory = (): Kept => {
  const kept = new Map<string, string>();
  return {
    read: (key) => Effect.sync(() => kept.get(key) ?? null),
    write: (key, text) => Effect.sync(() => void kept.set(key, text)),
  };
};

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
    yield* Effect.forkScoped(
      Effect.repeat(
        Effect.flatMap(Effect.option(askSession), (found) =>
          Option.isSome(found) ? SubscriptionRef.set(last, found) : Effect.void,
        ),
        Schedule.spaced(ASK_AGAIN),
      ),
    );
    return {
      session: freshFrom(last),
      protocol: (computer) =>
        sameOrigin(`/c/${encodeURIComponent(computer)}/rpc`),
      kept: inMemory(),
    };
  }),
);

type Given<A> =
  | ReadonlyArray<A>
  | SubscriptionRef.SubscriptionRef<ReadonlyArray<A>>;

export type FakeOptions = {
  readonly protocol: (computer: string) => Layer.Layer<RpcClient.Protocol>;
  readonly kept?: Kept;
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
    kept: options.kept ?? inMemory(),
  });

export const Transports = { real, fake, inMemory } as const;
