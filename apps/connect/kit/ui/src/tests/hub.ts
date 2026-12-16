import {
  Context,
  Effect,
  Layer,
  Queue,
  Schema,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import {
  CallFailed,
  CallsRpc,
  ChatRpc,
  ComputersRpc,
  type ComputersState,
  type Encoded,
  FileNotFound,
  FilesRpc,
  HostRefused,
  HostRpc,
  LifecycleRpc,
  noChat,
  noPhoneState,
  type PageState,
  PhoneRpc,
  type PhoneState,
  type SharedLink,
  type Storage,
  type Tidied,
  type TidyAsked,
  type Touch,
  zeroInsets,
} from '@kestack/connect-host-contract';
import type {
  AnyAction,
  AnyDefinition,
} from '@kestack/connect-plugin-contract';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { Host, type HostService } from '../services/host/contract/index.ts';
import { hostOver } from '../services/host/real/index.ts';

type Handler = (
  input: any,
) => Effect.Effect<any, any> | Stream.Stream<any, any>;

const json = (schema: Schema.Top) =>
  Schema.toCodecJson(schema) as unknown as Schema.Codec<unknown, unknown>;

const actionOf = (definition: AnyDefinition, name: string) =>
  (definition.actions as ReadonlyArray<AnyAction>).find(
    (action) => action.name === name,
  );

const inputOf = (action: AnyAction, input: Encoded | undefined) =>
  action.input === undefined
    ? Effect.succeed(undefined)
    : Schema.decodeUnknownEffect(
        json(Schema.Struct(action.input as Schema.Struct.Fields)),
      )(input);

const failedOf = (action: AnyAction) => (error: unknown) =>
  Effect.flatMap(
    Effect.orDie(Schema.encodeUnknownEffect(json(action.error))(error)),
    (encoded) => Effect.fail(new CallFailed({ error: encoded as Encoded })),
  );

const answerOf = (action: AnyAction) => (value: unknown) =>
  Effect.orDie(
    Schema.encodeUnknownEffect(json(action.output))(value),
  ) as Effect.Effect<Encoded>;

export interface HubOptions {
  readonly storage: Storage;
  readonly account?: string;
  readonly offline?: boolean;
  readonly definition: AnyDefinition;
  readonly handlers: Readonly<Record<string, Handler>>;
  readonly files?: Readonly<Record<string, Uint8Array>>;
  readonly chat?: Partial<Parameters<typeof ChatRpc.toLayer>[0]>;
}

export const stubHub = (options: HubOptions) => {
  const computers = Effect.runSync(
    SubscriptionRef.make<ComputersState>({
      account: options.account ?? 'ada',
      storage: options.storage,
      computers: [
        {
          id: 'mac',
          name: 'Mac',
          online: true,
          kind: null,
          version: null,
          status: null,
        },
      ],
    }),
  );
  const phone = Effect.runSync(
    SubscriptionRef.make<PhoneState>({
      ...noPhoneState,
      offers: { feel: true, notify: true, download: false, links: true },
    }),
  );
  const page = Effect.runSync(
    SubscriptionRef.make<PageState>({
      insets: zeroInsets,
      screen: zeroInsets,
      theme: 'light',
      version: null,
      installed: null,
    }),
  );
  const tidies = Effect.runSync(Queue.unbounded<TidyAsked>());
  const seen = {
    calls: [] as Array<string>,
    restarted: [] as Array<string>,
    cancelled: 0,
    felt: [] as Array<Touch>,
    notified: [] as Array<string>,
    taken: [] as Array<string>,
    opened: [] as Array<string>,
    saved: [] as Array<string>,
    immersive: [] as Array<boolean>,
    drawn: 0,
    tidied: [] as Array<Tidied>,
  };
  const refusing = new Set<string>();

  const asked = (computer: string, name: string) =>
    Effect.gen(function* () {
      seen.calls.push(`${computer}·${name}`);
      if (refusing.has(computer))
        return yield* new HostRefused({ why: `${computer} is away` });
      const action = actionOf(options.definition, name);
      const handler = options.handlers[name];
      if (action === undefined || handler === undefined)
        return yield* new HostRefused({ why: `No action ${name}` });
      return { action, handler };
    });

  const layer = Layer.mergeAll(
    ComputersRpc.toLayer({
      Computers: () =>
        options.offline === true
          ? Stream.never
          : SubscriptionRef.changes(computers),
    }),
    CallsRpc.toLayer({
      Call: ({ computer, action: name, input }) =>
        Effect.gen(function* () {
          const { action, handler } = yield* asked(computer, name);
          const given = yield* Effect.orDie(inputOf(action, input));
          const result = handler(given) as Effect.Effect<unknown, unknown>;
          return yield* result.pipe(
            Effect.catch(failedOf(action)),
            Effect.flatMap(answerOf(action)),
          );
        }),
      Stream: ({ computer, action: name, input }) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const { action, handler } = yield* asked(computer, name);
            const given = yield* Effect.orDie(inputOf(action, input));
            return (handler(given) as Stream.Stream<unknown, unknown>).pipe(
              Stream.catch((error) =>
                Stream.fromEffect(failedOf(action)(error)),
              ),
              Stream.mapEffect(answerOf(action)),
              Stream.ensuring(Effect.sync(() => void (seen.cancelled += 1))),
            );
          }),
        ),
      Restart: ({ computer }) =>
        refusing.has(computer)
          ? Effect.fail(new HostRefused({ why: `${computer} is away` }))
          : Effect.sync(() => void seen.restarted.push(computer)),
    }),
    FilesRpc.toLayer({
      ReadFile: ({ path, range }) => {
        const body = options.files?.[path];
        if (body === undefined) return Stream.fail(new FileNotFound({ path }));
        const from = range?.offset ?? 0;
        const to = range === undefined ? body.byteLength : from + range.length;
        return Stream.make(
          { _tag: 'Head' as const, size: body.byteLength, type: 'text/plain' },
          { _tag: 'Bytes' as const, bytes: body.slice(from, to) },
        );
      },
      FileLink: ({ computer, path }) =>
        options.files?.[path] === undefined
          ? Effect.fail(new FileNotFound({ path }))
          : Effect.succeed({
              url: `https://hub.test/file/${computer}/${path}`,
              until: 1,
            }),
    }),
    PhoneRpc.toLayer({
      Phone: () => SubscriptionRef.changes(phone),
      Feel: ({ touch }) => Effect.sync(() => void seen.felt.push(touch)),
      Notify: ({ title }) => Effect.sync(() => void seen.notified.push(title)),
      Download: () => Effect.fail(new HostRefused({ why: 'No downloads' })),
      ReadDownload: () => Effect.fail(new HostRefused({ why: 'No downloads' })),
      RemoveDownload: () => Effect.void,
      TakeLink: ({ id }) =>
        Effect.andThen(
          Effect.sync(() => void seen.taken.push(id)),
          SubscriptionRef.update(phone, (now) => ({
            ...now,
            links: now.links.filter((link) => link.id !== id),
          })),
        ),
      OpenLink: ({ url }) => Effect.sync(() => void seen.opened.push(url)),
      SaveFile: ({ name, type, bytes }) =>
        Effect.sync(
          () =>
            void seen.saved.push(
              `${name} ${type} ${new TextDecoder().decode(bytes)}`,
            ),
        ),
    }),
    ChatRpc.toLayer({ ...noChat('No agent here'), ...options.chat }),
    LifecycleRpc.toLayer({
      Page: () => SubscriptionRef.changes(page),
      Drawn: () => Effect.sync(() => void (seen.drawn += 1)),
      SetImmersive: ({ immersive }) =>
        Effect.sync(() => void seen.immersive.push(immersive)),
      OpenSettings: () => Effect.void,
      CheckForUpdate: () => Effect.void,
      UpdateNow: () => Effect.void,
      Tidy: () => Stream.fromQueue(tidies),
      Tidied: (answer) => Effect.sync(() => void seen.tidied.push(answer)),
    }),
  );

  return {
    layer,
    seen,
    refuse: (computer: string) =>
      Effect.sync(() => void refusing.add(computer)),
    setPage: (change: Partial<PageState>) =>
      SubscriptionRef.update(page, (now) => ({ ...now, ...change })),
    share: (link: SharedLink) =>
      SubscriptionRef.update(phone, (now) => ({
        ...now,
        links: [...now.links, link],
      })),
    tidy: (asked: TidyAsked) => Queue.offer(tidies, asked),
  };
};

export type StubHub = ReturnType<typeof stubHub>;

const channel = Effect.acquireRelease(
  Effect.sync(() => new MessageChannel()),
  ({ port1, port2 }) =>
    Effect.sync(() => {
      port1.close();
      port2.close();
    }),
);

export const guestOf = (
  hub: StubHub,
): Effect.Effect<HostService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const { port1, port2 } = yield* channel;
    yield* Layer.build(
      server(HostRpc, port2).pipe(
        Layer.provide(hub.layer),
      ) as Layer.Layer<never>,
    );
    const context = yield* Layer.build(hostOver(port1));
    return Context.get(context, Host);
  });
