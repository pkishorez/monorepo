import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import {
  Computer,
  Phone,
  Plugin,
  Transports,
} from '@kestack/connect-plugin/ui';
import { Fake } from '@kestack/kabuki/fake';
import { BotPlugin } from '../../../plugin.ts';
import { botServer } from '../../../server/serve.ts';
import {
  fakeHarness,
  STATUS,
} from '../../../server/services/harness/fake/index.ts';
import { counted } from '../../../server/services/ids/fake/index.ts';
import {
  CLOUD,
  Cloud,
  type CloudStore,
  fakeUpstream,
  storeOf,
} from '../../../server/services/upstream/fake/index.ts';
import { BotReplica } from '../index.ts';

const Claude = Schema.Literals(['ready', 'missing', 'signedOut']);

const World = Schema.Struct({
  computers: Schema.Array(Computer),
  claude: Schema.Record(Schema.String, Claude),
  held: Schema.Boolean,
  shared: Schema.Array(
    Schema.Struct({ id: Schema.String, url: Schema.String, at: Schema.Finite }),
  ),
  taken: Schema.Array(Schema.String),
  cloud: Cloud,
});

type World = typeof World.Type;

export const COMPUTERS: World['computers'] = [
  { id: 'mini', name: 'Mac mini', online: true },
  { id: 'air', name: 'MacBook Air', online: true },
];

const PROBLEM: Readonly<Record<typeof Claude.Type, string | null>> = {
  ready: null,
  missing: 'Install Claude Code from claude.com/claude-code, then sign in.',
  signedOut: 'Open Terminal and run claude to sign in.',
};

const ruled = (
  state: SubscriptionRef.SubscriptionRef<World>,
  computer: string,
) =>
  Effect.map(SubscriptionRef.get(state), (now) => {
    const claude = now.claude[computer] ?? 'ready';
    return {
      ...STATUS,
      state: claude,
      account: claude === 'ready' ? STATUS.account : null,
      problem: PROBLEM[claude],
    };
  });

const cloudOf = (state: SubscriptionRef.SubscriptionRef<World>) =>
  storeOf(
    state,
    (world) => world.cloud,
    (world, cloud) => ({ ...world, cloud }),
  );

const TIDY = {
  id: null,
  name: 'Tidy videos',
  instructions:
    'Each morning, remove the videos I’ve already watched, and tell me what you removed.',
  model: 'sonnet',
  apps: [{ plugin: 'video', computers: ['mini'], ask: true }],
  web: { search: false, fetch: false },
  schedule: { days: [0, 1, 2, 3, 4, 5, 6], time: '09:00' },
};

const DIGEST = {
  id: null,
  name: 'Morning digest',
  instructions:
    'List my videos and to-dos, and write me a short summary of the day ahead.',
  model: 'haiku',
  apps: [
    { plugin: 'video', computers: ['mini'], ask: true },
    { plugin: 'todos', computers: ['mini'], ask: true },
  ],
  web: { search: true, fetch: false },
  schedule: { days: [1, 2, 3, 4, 5], time: '08:00' },
};

const seeded = (
  client: Effect.Success<ReturnType<typeof serverOn>>['client'],
) =>
  Effect.gen(function* () {
    const digest = yield* client.save_bot(DIGEST);
    yield* client.run_bot({
      bot: digest.id,
      message: 'List my videos and to-dos.',
    });
    const tidy = yield* client.save_bot(TIDY);
    yield* client.run_bot({
      bot: tidy.id,
      message: 'Remove the video “Cats being cats”.',
    });
  });

const serverOn = (
  state: SubscriptionRef.SubscriptionRef<World>,
  cloud: CloudStore,
  computer: string,
) =>
  ServerPlugin.test(
    BotPlugin,
    botServer(
      Layer.mergeAll(
        counted,
        fakeHarness(
          ruled(state, computer),
          SubscriptionRef.changes(state).pipe(Stream.map(({ held }) => held)),
        ),
        fakeUpstream(cloud),
      ),
    ),
    { computer },
  ).pipe(Effect.orDie);

export const INITIAL: World = {
  computers: COMPUTERS,
  claude: { mini: 'ready', air: 'ready' },
  held: false,
  shared: [],
  taken: [],
  cloud: CLOUD,
};

export const fakeTransport = (state: SubscriptionRef.SubscriptionRef<World>) =>
  Effect.gen(function* () {
    const cloud = cloudOf(state);
    const protocols = new Map<string, Layer.Layer<never>>();
    for (const { id } of COMPUTERS) {
      const server = yield* serverOn(state, cloud, id);
      if (id === 'mini') yield* Effect.orDie(seeded(server.client));
      protocols.set(id, server.protocol as Layer.Layer<never>);
    }
    return Transports.fake({
      session: SubscriptionRef.changes(state).pipe(
        Stream.map((now) => ({ account: 'test', computers: now.computers })),
        Stream.changesWith((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      ),
      protocol: (computer) =>
        (protocols.get(computer) ??
          Layer.effectContext(Effect.die(computer))) as never,
    });
  });

const phoneOf = (state: SubscriptionRef.SubscriptionRef<World>) =>
  Layer.succeed(Phone, {
    offers: Effect.succeed({
      feel: true,
      notify: true,
      download: false,
      links: true,
    }),
    feel: () => Effect.void,
    notify: () => Effect.void,
    links: SubscriptionRef.changes(state).pipe(
      Stream.flatMap((now) =>
        Stream.fromIterable(
          now.shared.filter(({ id }) => !now.taken.includes(id)),
        ),
      ),
      Stream.changesWith((a, b) => a.id === b.id),
    ),
    took: (id) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        taken: [...now.taken, id],
      })),
  });

const Named = Schema.Struct({ computer: Schema.String });

const set = (
  state: SubscriptionRef.SubscriptionRef<World>,
  edit: (world: World) => World,
) => SubscriptionRef.update(state, edit);

export const connect = Fake.make({
  name: 'connect',
  state: World,
  initial: INITIAL,
  controls: {
    ComputerGoesAway: Fake.control(
      World,
      Named.annotate({
        description:
          'One Computer stops answering, as when it sleeps or loses its network.',
      }),
      ({ computer }, state) =>
        set(state, (now) => ({
          ...now,
          computers: now.computers.map((each) =>
            each.id === computer ? { ...each, online: false } : each,
          ),
        })),
    ),
    ClaudeSignsOut: Fake.control(
      World,
      Named.annotate({
        description:
          'Claude Code on one Computer is signed out, so its bots can’t run.',
      }),
      ({ computer }, state) =>
        set(state, (now) => ({
          ...now,
          claude: { ...now.claude, [computer]: 'signedOut' },
        })),
    ),
    ClaudeSlowsDown: Fake.control(
      World,
      Schema.Struct({ slow: Schema.Boolean }).annotate({
        description:
          'Claude takes its time to finish each run while slow is true, so a run stays Running.',
      }),
      ({ slow }, state) => set(state, (now) => ({ ...now, held: slow })),
    ),
    LinkShared: Fake.control(
      World,
      Schema.Struct({ url: Schema.String }).annotate({
        description:
          'Another app on the phone shares a link, and the Hub gives it to Bot',
      }),
      ({ url }, state) =>
        set(state, (now) => ({
          ...now,
          shared: [
            ...now.shared,
            { id: `link-${now.shared.length + 1}`, url, at: 0 },
          ],
        })),
    ),
    CloudGoesAway: Fake.control(
      World,
      Schema.Struct({}).annotate({
        description:
          'Connect’s Cloud can’t be reached, so bots can’t list or use apps.',
      }),
      (_, state) =>
        set(state, (now) => ({ ...now, cloud: { ...now.cloud, away: true } })),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.map(fakeTransport(state), (transport) =>
        Plugin.layer({
          replicas: [BotReplica],
          transport,
          phone: phoneOf(state),
        }),
      ),
    ),
});
