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

export const usable = ({ online, status }: Computer): boolean =>
  online &&
  (status === undefined || status === null || status._tag === 'Ready');

export const Session = DoorSession;
export type Session = typeof Session.Type;

export const Reach = Schema.Union([
  Schema.TaggedStruct('Answers', {}),
  Schema.TaggedStruct('Silent', { why: Schema.String }),
  Schema.TaggedStruct('Offline', {}),
]);
export type Reach = typeof Reach.Type;

const ANSWERS: Reach = { _tag: 'Answers' };

const OFFLINE: Reach = { _tag: 'Offline' };

export interface TransportService {
  readonly session: Stream.Stream<Session>;
  readonly reach: Stream.Stream<Reach>;
  readonly protocol: (computer: string) => Layer.Layer<RpcClient.Protocol>;
  readonly reload: (computer: string) => Effect.Effect<void, string>;
}

export class Transport extends Context.Service<Transport, TransportService>()(
  '@kestack/connect-plugin/Transport',
) {}

export const COMPUTERS_PATH = '/computers';

const ASK_AGAIN = '15 seconds';

const ASK_TWICE = '2 seconds';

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

const offlineHere = () => globalThis.navigator?.onLine === false;

const heardHere = (
  target: EventTarget | undefined,
  name: string,
  run: Effect.Effect<void>,
) =>
  target === undefined || typeof target.addEventListener !== 'function'
    ? Effect.void
    : Stream.runForEach(Stream.fromEventListener(target, name), () => run);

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
    const reach = yield* SubscriptionRef.make<Reach>(
      offlineHere() ? OFFLINE : ANSWERS,
    );
    const scope = yield* Effect.scope;
    const ask = askSession.pipe(
      Effect.retry({
        times: 1,
        schedule: Schedule.spaced(ASK_TWICE),
        while: () => !offlineHere(),
      }),
      Effect.matchEffect({
        onFailure: (why) =>
          SubscriptionRef.set(
            reach,
            offlineHere() ? OFFLINE : { _tag: 'Silent' as const, why },
          ),
        onSuccess: (found) =>
          Effect.andThen(
            SubscriptionRef.set(last, Option.some(found)),
            SubscriptionRef.set(reach, ANSWERS),
          ),
      }),
    );
    const askSoon = Effect.andThen(Effect.sleep(WATCH_EVERY), ask);
    yield* Effect.forkScoped(Effect.repeat(ask, Schedule.spaced(ASK_AGAIN)));
    yield* Effect.forkScoped(
      heardHere(
        globalThis.window,
        'offline',
        SubscriptionRef.set(reach, OFFLINE),
      ),
    );
    yield* Effect.forkScoped(heardHere(globalThis.window, 'online', ask));
    yield* Effect.forkScoped(
      heardHere(
        globalThis.document,
        'visibilitychange',
        Effect.suspend(() =>
          globalThis.document.visibilityState === 'visible' ? ask : Effect.void,
        ),
      ),
    );
    return {
      session: freshFrom(last),
      reach: SubscriptionRef.changes(reach).pipe(
        Stream.changesWith((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      ),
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
  readonly reach?: TransportService['reach'];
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
    reach: options.reach ?? Stream.concat(Stream.make(ANSWERS), Stream.never),
    protocol: options.protocol,
    reload: options.reload ?? (() => Effect.void),
  });

export const Transports = { real, fake } as const;
