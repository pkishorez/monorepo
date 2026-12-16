import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import {
  ComputerKind,
  PluginStatus,
} from '@kestack/connect-plugin-contract/shared';
import {
  CallFailed,
  type ComputersState,
  type Encoded,
  HostRefused,
  type PageState,
} from '@kestack/connect-host-contract';
import { Host } from '../services/host/contract/index.js';

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
  kind: Schema.optionalKey(Schema.NullOr(ComputerKind)),
  version: Schema.optionalKey(Schema.NullOr(Schema.String)),
  status: Schema.optionalKey(Schema.NullOr(PluginStatus)),
  updateRequired: Schema.optionalKey(Schema.Boolean),
});
export type Computer = typeof Computer.Type;

export const Release = Schema.Struct({
  version: Schema.String,
  note: Schema.String,
  builtAt: Schema.NullOr(Schema.Finite),
});
export type Release = typeof Release.Type;

export const usable = ({ online, status, updateRequired }: Computer): boolean =>
  online &&
  updateRequired !== true &&
  (status === undefined || status === null || status._tag === 'Ready');

export const Session = Schema.Struct({
  account: Schema.String,
  computers: Schema.Array(Computer),
  ui: Schema.optionalKey(Schema.NullOr(Schema.String)),
  release: Schema.optionalKey(Schema.NullOr(Release)),
});
export type Session = typeof Session.Type;

export const Reach = Schema.Union([
  Schema.TaggedStruct('Answers', {}),
  Schema.TaggedStruct('Silent', { why: Schema.String }),
  Schema.TaggedStruct('Offline', {}),
]);
export type Reach = typeof Reach.Type;

const ANSWERS: Reach = { _tag: 'Answers' };

const OFFLINE: Reach = { _tag: 'Offline' };

export type CallError = CallFailed | HostRefused;

export interface TransportService {
  readonly session: Stream.Stream<Session>;
  readonly reach: Stream.Stream<Reach>;
  readonly call: (
    computer: string,
    action: string,
    input: Encoded | undefined,
  ) => Effect.Effect<Encoded, CallError>;
  readonly stream: (
    computer: string,
    action: string,
    input: Encoded | undefined,
  ) => Stream.Stream<Encoded, CallError>;
  readonly reload: (computer: string) => Effect.Effect<void, string>;
}

export class Transport extends Context.Service<Transport, TransportService>()(
  '@kestack/connect-plugin/Transport',
) {}

const same = <A>(a: A, b: A) => JSON.stringify(a) === JSON.stringify(b);

const offlineHere = () => globalThis.navigator?.onLine === false;

const heard = (name: 'online' | 'offline') => {
  const target = globalThis.window as EventTarget | undefined;
  return target === undefined || typeof target.addEventListener !== 'function'
    ? Stream.empty
    : Stream.fromEventListener(target, name);
};

const reachHere: Stream.Stream<Reach> = Stream.concat(
  Stream.sync(() => (offlineHere() ? OFFLINE : ANSWERS)),
  Stream.merge(
    Stream.map(heard('online'), (): Reach => ANSWERS),
    Stream.map(heard('offline'), (): Reach => OFFLINE),
  ),
).pipe(Stream.changesWith(same));

const sessionOf = (
  { account, computers }: ComputersState,
  page: Pick<PageState, 'version' | 'update'> | null,
): Session => ({
  account,
  computers: computers.map(
    ({ id, name, online, kind, version, status, updateRequired }) => ({
      id,
      name,
      online,
      kind,
      version,
      status,
      ...(updateRequired === undefined ? {} : { updateRequired }),
    }),
  ),
  ui: page?.update?.served ?? page?.version?.version ?? null,
  release: page?.version ?? null,
});

const overHost: Layer.Layer<Transport, never, Host> = Layer.effect(
  Transport,
  Effect.map(Host, (host) => ({
    session: Stream.zipLatestWith(
      host.computers,
      Stream.concat(
        Stream.make(null),
        host.page.pipe(
          Stream.map(({ version, update }) =>
            update === undefined ? { version } : { version, update },
          ),
        ),
      ),
      sessionOf,
    ).pipe(Stream.changesWith(same)),
    reach: reachHere,
    call: (computer, action, input) =>
      host.call({
        computer,
        action,
        ...(input === undefined ? {} : { input }),
      }),
    stream: (computer, action, input) =>
      host.stream({
        computer,
        action,
        ...(input === undefined ? {} : { input }),
      }),
    reload: (computer) =>
      host.restart(computer).pipe(Effect.mapError(({ why }) => why)),
  })),
);

type Protocol = Layer.Layer<RpcClient.Protocol>;

const opaque = (action: string, stream: boolean) =>
  RpcGroup.make(
    Rpc.make(action, {
      payload: Schema.UndefinedOr(Schema.Unknown),
      success: Schema.Unknown,
      error: Schema.Unknown,
      ...(stream ? { stream: true } : {}),
    }),
  );

const whyOf = (cause: unknown) =>
  cause instanceof Error
    ? cause.message
    : typeof cause === 'string'
      ? cause
      : JSON.stringify(cause);

const isClientError = (error: unknown) =>
  error !== null &&
  typeof error === 'object' &&
  '_tag' in error &&
  error._tag === 'RpcClientError';

const failedOf = (error: unknown): CallError =>
  isClientError(error)
    ? new HostRefused({ why: whyOf(error) })
    : new CallFailed({ error: error as Encoded });

const opaqueClient = (protocol: Protocol, action: string, stream: boolean) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(protocol);
    const rpc = yield* RpcClient.make(opaque(action, stream)).pipe(
      Effect.provideContext(context),
    );
    return (rpc as unknown as Record<string, (input: unknown) => unknown>)[
      action
    ]!;
  }).pipe(Effect.mapError((cause) => new HostRefused({ why: whyOf(cause) })));

const callOver = (
  protocol: Protocol,
  action: string,
  input: Encoded | undefined,
): Effect.Effect<Encoded, CallError> =>
  Effect.scoped(
    Effect.flatMap(opaqueClient(protocol, action, false), (send) =>
      (send(input) as Effect.Effect<Encoded, unknown>).pipe(
        Effect.mapError(failedOf),
      ),
    ),
  );

const streamOver = (
  protocol: Protocol,
  action: string,
  input: Encoded | undefined,
): Stream.Stream<Encoded, CallError> =>
  Stream.unwrap(
    Effect.map(opaqueClient(protocol, action, true), (send) =>
      (send(input) as Stream.Stream<Encoded, unknown>).pipe(
        Stream.mapError(failedOf),
      ),
    ),
  );

type Given<A> =
  | ReadonlyArray<A>
  | SubscriptionRef.SubscriptionRef<ReadonlyArray<A>>;

export type FakeOptions = {
  readonly protocol?: (computer: string) => Protocol;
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

const fakeSessionOf = (options: FakeOptions): Stream.Stream<Session> => {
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

const noProtocol = (computer: string) =>
  new HostRefused({ why: `This fake calls no Computer, ${computer}` });

const fake = (options: FakeOptions): Layer.Layer<Transport> =>
  Layer.succeed(Transport, {
    session: fakeSessionOf(options),
    reach: options.reach ?? Stream.concat(Stream.make(ANSWERS), Stream.never),
    call: (computer, action, input) =>
      options.protocol === undefined
        ? Effect.fail(noProtocol(computer))
        : callOver(options.protocol(computer), action, input),
    stream: (computer, action, input) =>
      options.protocol === undefined
        ? Stream.fail(noProtocol(computer))
        : streamOver(options.protocol(computer), action, input),
    reload: options.reload ?? (() => Effect.void),
  });

export const Transports = { host: overHost, fake } as const;
