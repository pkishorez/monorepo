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
import { FetchHttpClient, HttpClient } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import {
  DoorComputer,
  DoorSession,
  RESTART_PATH,
  SESSION_PATH,
  UI_SERVED_ATTRIBUTE,
} from '@kestack/connect-protocol/forward';
import {
  keep,
  type Live,
  LIVE_PATH,
  type Lives,
  sightHere,
} from '@kestack/connect-protocol/live';
import type { DoorFetch } from '../services/host/contract/index.js';
import { directFetch, doorRpcUrl, viaDoor } from './door.js';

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

const ASK_TWICE = '2 seconds';

const REPORTS_WITHIN = '1 second';

const doorClient = (fetch: DoorFetch) =>
  Layer.effect(
    HttpClient.HttpClient,
    Effect.map(HttpClient.HttpClient, (client) =>
      HttpClient.transform(client, (response) =>
        Effect.provideService(response, FetchHttpClient.Fetch, viaDoor(fetch)),
      ),
    ),
  ).pipe(Layer.provide(FetchHttpClient.layer));

const onDoor = (fetch: DoorFetch, path: string) =>
  RpcClient.layerProtocolHttp({ url: doorRpcUrl(path) }).pipe(
    Layer.provide([doorClient(fetch), RpcSerialization.layerNdjson]),
  );

const askSession = (fetch: DoorFetch) =>
  Effect.tryPromise({
    try: () =>
      fetch(SESSION_PATH, { cache: 'no-store' }).then((answer) =>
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

const askRestart = (fetch: DoorFetch, computer: string) =>
  Effect.tryPromise({
    try: async () => {
      const answer = await fetch(
        `/c/${encodeURIComponent(computer)}${RESTART_PATH}`,
        { method: 'POST' },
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

const same = <A>(a: A, b: A) => JSON.stringify(a) === JSON.stringify(b);

const ownPlugin = ({ plugins }: Extract<Live, { _tag: 'Live' }>) =>
  Object.values(plugins)[0];

const shownLive = (computer: Computer, live: Live | undefined): Computer => {
  if (live?._tag === 'Down') return { ...computer, online: false };
  if (live?._tag !== 'Live') return computer;
  const plugin = ownPlugin(live);
  return plugin === undefined
    ? { ...computer, online: true, status: { _tag: 'Preparing' } }
    : {
        ...computer,
        online: true,
        version: plugin.version || null,
        status: plugin.status,
      };
};

const shownSession = (session: Session, lives: Lives): Session => ({
  ...session,
  computers: session.computers.map((computer) =>
    shownLive(computer, lives[computer.id]),
  ),
});

const servedNow = ({ ui, computers }: Session, lives: Lives): string | null =>
  ui != null &&
  computers.some(
    ({ id, version }) => version === ui && lives[id]?._tag !== 'Down',
  )
    ? ui
    : null;

const isStale = ({ ui, computers }: Session, lives: Lives): boolean =>
  computers.some((computer) => {
    const live = lives[computer.id];
    if (live?._tag !== 'Live') return false;
    const version = ownPlugin(live)?.version || null;
    return (
      ownPlugin(live) === undefined ||
      version !== (computer.version ?? null) ||
      (version !== null && ui == null)
    );
  });

export const tellServed = (version: string | null) =>
  globalThis.document?.documentElement.setAttribute(
    UI_SERVED_ATTRIBUTE,
    version ?? '',
  );

const over = (fetch: DoorFetch): Layer.Layer<Transport> =>
  Layer.effect(
    Transport,
    Effect.gen(function* () {
      const offline = yield* SubscriptionRef.make(offlineHere());
      const keeper = yield* keep<Session>({
        ask: askSession(fetch).pipe(
          Effect.retry({
            times: 1,
            schedule: Schedule.spaced(ASK_TWICE),
            while: () => !offlineHere(),
          }),
          Effect.tap(() => SubscriptionRef.set(offline, false)),
          Effect.tapError(() =>
            Effect.suspend(() => SubscriptionRef.set(offline, offlineHere())),
          ),
        ),
        computers: ({ computers }) => computers.map(({ id }) => id),
        isStale,
        open: (computer) => (signal) =>
          fetch(`/c/${encodeURIComponent(computer)}${LIVE_PATH}`, {
            method: 'POST',
            cache: 'no-store',
            signal,
          }),
        sight: yield* sightHere,
      });
      const sessions = keeper.changes.pipe(
        Stream.filter(({ answer }) => Option.isSome(answer)),
        Stream.map(({ answer, lives }) => ({
          session: Option.getOrThrow(answer),
          lives,
        })),
      );
      yield* Effect.forkScoped(
        heardHere(
          globalThis.window,
          'offline',
          SubscriptionRef.set(offline, true),
        ),
      );
      yield* Effect.forkScoped(
        heardHere(globalThis.window, 'online', keeper.ask),
      );
      yield* Effect.forkScoped(
        sessions.pipe(
          Stream.map(({ session, lives }) => servedNow(session, lives)),
          Stream.changes,
          Stream.runForEach((version) =>
            Effect.sync(() => tellServed(version)),
          ),
        ),
      );
      return {
        session: sessions.pipe(
          Stream.map(({ session, lives }) => shownSession(session, lives)),
          Stream.changesWith(same),
        ),
        reach: Stream.zipLatestWith(
          SubscriptionRef.changes(offline),
          keeper.changes,
          (isOffline, { failed }): Reach =>
            isOffline
              ? OFFLINE
              : failed === null
                ? ANSWERS
                : { _tag: 'Silent', why: failed },
        ).pipe(Stream.changesWith(same)),
        protocol: (computer) =>
          onDoor(fetch, `/c/${encodeURIComponent(computer)}/rpc`),
        reload: (computer) =>
          askRestart(fetch, computer).pipe(
            Effect.andThen(Effect.sleep(REPORTS_WITHIN)),
            Effect.andThen(keeper.ask),
          ),
      };
    }),
  );

const real = over(directFetch);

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

export const Transports = { real, over, fake } as const;
