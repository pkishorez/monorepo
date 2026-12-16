import type { Scope } from 'effect';
import {
  Clock,
  Context,
  Duration,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { RpcClient } from 'effect/rpc';
import {
  HostRefused,
  InstalledPage,
  zeroInsets,
} from '@kestack/connect-host-contract';
import type { PluginStatus } from '@kestack/connect-plugin-contract/shared';
import { Fake } from '@kestack/kabuki/fake';
import type { Control } from '@kestack/kabuki/fake/types';
import { RetryAfter } from '@kestack/replica-toolkit';
import { fakeHere } from './services/here/fake/index.js';
import { Host } from './services/host/contract/index.js';
import { fakeAgent, fakeHost, noAgent } from './services/host/fake/index.js';
import type {
  AnyAction,
  AnyDefinition,
} from '@kestack/connect-plugin-contract';
import type { FakeWorld } from '@kestack/kabuki/fake';
import { client } from './client.js';
import {
  AgentChoices,
  ChatList,
  ChatRows,
  Computer,
  Reach,
  Release,
  Transport,
  Transports,
  usable,
} from './shared/index.js';

const Link = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  at: Schema.Finite,
});

const fields = {
  computers: Schema.Array(Computer),
  unanswering: Schema.Array(Schema.String),
  reach: Reach,
  slow: Schema.Boolean,
  reloadFails: Schema.NullOr(Schema.String),
  shared: Schema.Array(Link),
  taken: Schema.Array(Schema.String),
  installed: Schema.NullOr(InstalledPage),
  door: Schema.NullOr(Schema.String),
  release: Schema.NullOr(Release),
};

const Connected = Schema.Struct(fields);
type Connected = typeof Connected.Type;

type State<W extends Connected> = SubscriptionRef.SubscriptionRef<W>;

const initial: Connected = {
  computers: [
    { id: 'ada', name: 'Ada-MacBook', online: true },
    { id: 'studio', name: 'Studio', online: true },
    { id: 'nas', name: 'Basement NAS', online: false },
  ],
  unanswering: [],
  reach: { _tag: 'Answers' },
  slow: false,
  reloadFails: null,
  shared: [],
  taken: [],
  installed: null,
  door: null,
  release: null,
};

const same = <A>(one: A, other: A) =>
  JSON.stringify(one) === JSON.stringify(other);

const changed = <W extends Connected>(
  state: State<W>,
  change: (now: W) => Partial<Connected>,
) => SubscriptionRef.update(state, (now) => ({ ...now, ...change(now) }));

const onOne =
  <W extends Connected>(state: State<W>, computer: string) =>
  (change: (now: W) => Partial<Connected>) =>
    Effect.flatMap(SubscriptionRef.get(state), (now) =>
      now.computers.some(({ id }) => id === computer)
        ? changed(state, change)
        : Effect.fail(`no Computer ${computer}`),
    );

const turned =
  <W extends Connected>(state: State<W>, computer: string) =>
  (to: Partial<Computer>) =>
    onOne(
      state,
      computer,
    )((now) => ({
      computers: now.computers.map((each) =>
        each.id === computer ? { ...each, ...to } : each,
      ),
    }));

const asked = <F extends Schema.Struct.Fields>(of: F, description: string) =>
  Schema.Struct(of).annotate({ description });

const Named = (description: string) =>
  asked({ computer: Schema.String }, description);

const statuses = (status: PluginStatus) => ({ online: true, status });

const controls = <W extends Connected>(
  World: Schema.Codec<W, unknown, never, never>,
) =>
  ({
    ComputerGoesAway: Fake.control(
      World,
      Named('One Computer sleeps or loses its network'),
      ({ computer }, state) => turned(state, computer)({ online: false }),
    ),
    ComputerComesBack: Fake.control(
      World,
      Named('One Computer is online again'),
      ({ computer }, state) =>
        Effect.andThen(
          changed(state, (now) => ({
            unanswering: now.unanswering.filter((id) => id !== computer),
          })),
          turned(state, computer)({ online: true }),
        ),
    ),
    ComputerStopsAnswering: Fake.control(
      World,
      Named('One Computer looks online, and every call to it fails'),
      ({ computer }, state) =>
        onOne(
          state,
          computer,
        )((now) => ({ unanswering: [...now.unanswering, computer] })),
    ),
    PluginTurnedOff: Fake.control(
      World,
      Named('The app is turned off on one Computer, which leaves the list'),
      ({ computer }, state) =>
        onOne(
          state,
          computer,
        )((now) => ({
          computers: now.computers.filter(({ id }) => id !== computer),
        })),
    ),
    PluginGetsReady: Fake.control(
      World,
      asked(
        { computer: Schema.String, line: Schema.NullOr(Schema.String) },
        'The app starts on one Computer, with what it says it is doing',
      ),
      ({ computer, line }, state) =>
        turned(state, computer)(statuses({ _tag: 'Starting', line })),
    ),
    PluginRuns: Fake.control(
      World,
      Named('The app is ready on one Computer'),
      ({ computer }, state) =>
        turned(state, computer)(statuses({ _tag: 'Ready' })),
    ),
    PluginFails: Fake.control(
      World,
      asked(
        { computer: Schema.String, why: Schema.String },
        'The app can’t run on one Computer, and says why',
      ),
      ({ computer, why }, state) =>
        turned(state, computer)(statuses({ _tag: 'Failed', why })),
    ),
    PluginStopped: Fake.control(
      World,
      Named('The app is stopped on one Computer'),
      ({ computer }, state) =>
        turned(state, computer)(statuses({ _tag: 'Stopped' })),
    ),
    ComputerNeedsUpdate: Fake.control(
      World,
      Named(
        'One Computer runs the app with actions this page can’t call, until it updates',
      ),
      ({ computer }, state) =>
        turned(state, computer)({ updateRequired: true }),
    ),
    ComputerUpdates: Fake.control(
      World,
      Named('One Computer updates the app, and this page can call it again'),
      ({ computer }, state) =>
        turned(state, computer)({ updateRequired: false }),
    ),
    ReloadsFail: Fake.control(
      World,
      asked({ why: Schema.String }, 'Every reload asked for is refused'),
      ({ why }, state) => changed(state, () => ({ reloadFails: why })),
    ),
    PhoneGoesOffline: Fake.control(
      World,
      asked({}, 'This phone loses its network'),
      (_, state) => changed(state, () => ({ reach: { _tag: 'Offline' } })),
    ),
    ConnectStopsAnswering: Fake.control(
      World,
      asked({}, 'Connect’s Cloud can’t be reached'),
      (_, state) =>
        changed(state, () => ({
          reach: { _tag: 'Silent', why: 'the door answered 502' },
        })),
    ),
    ConnectSlowsDown: Fake.control(
      World,
      asked({}, 'Connect takes its time to say which Computers there are'),
      (_, state) => changed(state, () => ({ slow: true })),
    ),
    ConnectAnswers: Fake.control(
      World,
      asked({}, 'This phone reaches Connect again, at once'),
      (_, state) =>
        changed(state, () => ({ reach: { _tag: 'Answers' }, slow: false })),
    ),
    LinkShared: Fake.control(
      World,
      asked(
        { url: Schema.String },
        'Another app on the phone shares a link, and the Hub gives it to this one',
      ),
      ({ url }, state) =>
        changed(state, (now) => ({
          shared: [
            ...now.shared,
            { id: `link-${now.shared.length + 1}`, url, at: 0 },
          ],
        })),
    ),
    OpensOnPhone: Fake.control(
      World,
      asked(
        { version: Schema.String },
        'The app runs from a copy of its page the phone downloaded and keeps',
      ),
      ({ version }, state) =>
        changed(state, () => ({
          installed: {
            version,
            installedAt: Date.parse('2026-12-01T09:30:00Z'),
            newer: null,
            busy: null,
            failed: null,
          },
          door: version,
        })),
    ),
    DoorServesVersion: Fake.control(
      World,
      asked(
        { version: Schema.String },
        'The app’s door now serves a newer page than the phone keeps',
      ),
      ({ version }, state) => changed(state, () => ({ door: version })),
    ),
    ReleaseComesOut: Fake.control(
      World,
      asked(
        {
          version: Schema.String,
          note: Schema.String,
          ago: Schema.Finite,
        },
        'Connect publishes a new release of the app, built so many seconds ago; each Computer still runs the one it has',
      ),
      ({ version, note, ago }, state) =>
        Effect.flatMap(Clock.currentTimeMillis, (now) =>
          changed(state, () => ({
            release: { version, note, builtAt: now - ago * 1000 },
          })),
        ),
    ),
    ComputerTakesRelease: Fake.control(
      World,
      Named(
        'One Computer downloads the newest release and restarts the app into it',
      ),
      ({ computer }, state) =>
        Effect.flatMap(SubscriptionRef.get(state), ({ release }) =>
          release === null
            ? Effect.fail('no release is out')
            : turned(state, computer)({ version: release.version }),
        ),
    ),
  }) satisfies Record<string, Control<W>>;

type Protocol = Layer.Layer<RpcClient.Protocol>;

const answering = <W extends Connected>(
  state: State<W>,
  computer: string,
  protocol: Protocol,
): Protocol =>
  Layer.unwrap(
    Effect.map(SubscriptionRef.get(state), ({ computers, unanswering }) =>
      unanswering.includes(computer) ||
      !computers.some((each) => each.id === computer && usable(each))
        ? (Layer.effectContext(
            Effect.fail(`${computer} stopped answering`),
          ) as never)
        : protocol,
    ),
  );

const offers = {
  feel: true,
  notify: true,
  download: false,
  links: true,
};

const noUpdates = Effect.fail(
  new HostRefused({ why: 'Fake Connect keeps no page to update' }),
);

const kept = <W extends Connected>(
  state: State<W>,
  change: (installed: InstalledPage, door: string) => InstalledPage,
) =>
  Effect.flatMap(SubscriptionRef.get(state), ({ installed, door }) =>
    installed === null
      ? noUpdates
      : changed(state, () => ({
          installed: change(installed, door ?? installed.version),
        })),
  );

const hostOf = <W extends Connected>(state: State<W>) => {
  const now = SubscriptionRef.changes(state);
  return Layer.effect(
    Host,
    Effect.map(Host, (base) =>
      Host.of({
        ...base,
        computers: now.pipe(
          Stream.map(({ computers }) => ({
            account: 'test',
            storage: 'ephemeral' as const,
            computers: computers.map((computer) => ({
              id: computer.id,
              name: computer.name,
              online: computer.online,
              kind: computer.kind ?? null,
              version: computer.version ?? null,
              status: computer.status ?? null,
              ...(computer.updateRequired === undefined
                ? {}
                : { updateRequired: computer.updateRequired }),
            })),
          })),
          Stream.changesWith(same),
        ),
        page: now.pipe(
          Stream.map(({ installed, release }) => ({
            insets: zeroInsets,
            screen: zeroInsets,
            theme: 'light' as const,
            version: release,
            installed,
          })),
          Stream.changesWith(same),
        ),
        links: now.pipe(
          Stream.flatMap((each) =>
            Stream.fromIterable(
              each.shared.filter(({ id }) => !each.taken.includes(id)),
            ),
          ),
          Stream.changesWith((one, other) => one.id === other.id),
        ),
        takeLink: (id) =>
          changed(state, (each) => ({ taken: [...each.taken, id] })),
        installed: now.pipe(
          Stream.map((each) => each.installed),
          Stream.changesWith(same),
        ),
        checkForUpdate: kept(state, (installed, door) => ({
          ...installed,
          newer: door === installed.version ? null : door,
        })),
        updateNow: kept(state, (installed, door) => ({
          ...installed,
          version: door,
          installedAt: Date.parse('2026-12-12T10:00:00Z'),
          newer: null,
        })),
      }),
    ),
  ).pipe(Layer.provide(fakeHost({ offers }).layer));
};

const UNRELEASED = '1.0.0';

const servedBy = (
  computers: ReadonlyArray<Computer>,
  release: Release | null,
): string | null => {
  const running = computers.filter(usable).map(({ version }) => version);
  return (
    running.find(
      (version) => version != null && version === release?.version,
    ) ??
    running.find((version) => version != null) ??
    null
  );
};

const serving = <W extends Connected>(
  state: State<W>,
  serve: (computer: string) => Effect.Effect<Protocol, never, Scope.Scope>,
) =>
  Effect.gen(function* () {
    const protocols = new Map<string, Protocol>();
    const { computers } = yield* SubscriptionRef.get(state);
    for (const { id } of computers) protocols.set(id, yield* serve(id));
    const now = SubscriptionRef.changes(state);
    return {
      host: hostOf(state),
      here: fakeHere({
        loaded: now.pipe(
          Stream.map(({ computers, release }) => ({
            version: servedBy(computers, release) ?? UNRELEASED,
            update: 'current' as const,
          })),
          Stream.changesWith(same),
        ),
      }),
      transport: Transports.fake({
        session: now.pipe(
          Stream.filter(({ reach, slow }) => reach._tag === 'Answers' && !slow),
          Stream.map(({ computers, release }) => ({
            account: 'test',
            computers,
            ui: servedBy(computers, release),
            release,
          })),
          Stream.changesWith(same),
        ),
        reach: now.pipe(
          Stream.map(({ reach }) => reach),
          Stream.changesWith(same),
        ),
        protocol: (computer) =>
          answering(
            state,
            computer,
            protocols.get(computer) ??
              (Layer.effectContext(Effect.die(computer)) as never),
          ),
        reload: (computer) =>
          Effect.flatMap(SubscriptionRef.get(state), ({ reloadFails }) =>
            reloadFails === null
              ? turned(state, computer)(statuses({ _tag: 'Ready' }))
              : Effect.fail(reloadFails),
          ),
      }),
    };
  });

const typedInput = (
  definition: AnyDefinition,
  name: string,
  input: unknown,
): Effect.Effect<unknown, string> => {
  const action = (definition.actions as ReadonlyArray<AnyAction>).find(
    (each) => each.name === name,
  );
  const typed = Schema.Struct(
    (action?.input ?? {}) as Schema.Struct.Fields,
  ) as unknown as Schema.Codec<unknown, unknown, never, never>;
  return Schema.is(typed)(input)
    ? Effect.succeed(input)
    : Schema.decodeUnknownEffect(typed)(input).pipe(
        Effect.mapError(() => `The input for ${name} doesn’t fit it`),
      );
};

const FAKE_RETRY = Duration.millis(50);

type Rows =
  | Context.Service.Identifier<typeof ChatRows>
  | Context.Service.Identifier<typeof ChatList>
  | Context.Service.Identifier<typeof AgentChoices>;

const agentOf = (definition: AnyDefinition) =>
  Layer.effectContext(
    Effect.gen(function* () {
      const hosts = yield* Effect.serviceOption(Host);
      const transports = yield* Effect.serviceOption(Transport);
      if (hosts._tag === 'None' || transports._tag === 'None')
        return Context.empty() as Context.Context<Host | Rows>;
      const host = hosts.value;
      if (host.agent !== noAgent)
        return Context.make(Host, host) as Context.Context<Host | Rows>;
      const transport = transports.value;
      const context = Context.make(Transport, transport);
      const actions = client(definition);
      const agent = yield* fakeAgent({
        definition,
        away: Stream.map(transport.reach, (reach) =>
          reach._tag === 'Answers'
            ? null
            : 'Can’t reach your Computers from here. You’re offline.',
        ),
        computers: Effect.map(Stream.runHead(transport.session), (session) =>
          session._tag === 'Some'
            ? session.value.computers.map(({ id, name, online }) => ({
                id,
                name,
                online,
              }))
            : [],
        ),
        run: (computer, action, input) => {
          const call = (
            actions.on(computer) as unknown as Record<
              string,
              (input: unknown) => Effect.Effect<unknown, unknown, Transport>
            >
          )[action];
          return call === undefined
            ? Effect.fail(`No action ${action}`)
            : Effect.provideContext(
                Effect.flatMap(typedInput(definition, action, input), call),
                context,
              );
        },
      });
      const withChats = Layer.succeed(Host, Host.of({ ...host, agent }));
      return yield* Layer.build(
        Layer.mergeAll(
          Layer.fresh(ChatRows.layer),
          Layer.fresh(ChatList.layer),
          Layer.fresh(AgentChoices.layer),
        ).pipe(
          Layer.provideMerge(withChats),
          Layer.provide(Layer.succeed(RetryAfter, FAKE_RETRY)),
        ),
      );
    }),
  );

const withAgent = <Out, E, R>(
  definition: AnyDefinition,
  world: FakeWorld<Out, E, R>,
): FakeWorld<Out, E, R> => ({
  ...world,
  layer: agentOf(definition).pipe(
    Layer.provideMerge(world.layer as Layer.Layer<any, E, R>),
  ) as unknown as Layer.Layer<Out, E, R>,
});

export const fakeConnect = {
  fields,
  initial,
  controls,
  serving,
  withAgent,
} as const;
