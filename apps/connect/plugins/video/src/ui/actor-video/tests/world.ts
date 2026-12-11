import {
  Deferred,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import {
  Computer,
  Phone,
  Plugin,
  Transports,
} from '@kestack/connect-plugin/ui';
import { Fake } from '@kestack/kabuki/fake';
import { VideoPlugin } from '../../../plugin.ts';
import { videoServer } from '../../../server/index.ts';
import { videosTable } from '../../../tables.ts';
import { fakeTools, type Tools, tools } from '../../../tests/fakes.ts';
import { Address } from '../../services/address/contract/index.ts';
import { fakeAddress } from '../../services/address/fake/index.ts';
import { Offline } from '../../services/offline/contract/index.ts';
import { fakeOffline } from '../../services/offline/fake/index.ts';
import { VideoReplica } from '../index.ts';
import { Copy } from '../logic/shared/shape.ts';

const Trimming = Schema.Struct({
  claudeAway: Schema.Boolean,
  held: Schema.Boolean,
  cutFails: Schema.NullOr(Schema.String),
  speechFails: Schema.NullOr(Schema.String),
});

const Shared = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  at: Schema.Finite,
});

const World = Schema.Struct({
  shared: Schema.Array(Shared),
  taken: Schema.Array(Schema.String),
  computers: Schema.Array(Computer),
  silent: Schema.Array(Schema.String),
  trimming: Trimming,
});

type World = typeof World.Type;

export const COMPUTERS: World['computers'] = [
  { id: 'ada', name: 'Ada-MacBook', online: true },
  { id: 'studio', name: 'Studio', online: true },
  { id: 'nas', name: 'Basement NAS', online: false },
];

const stored = {
  list: 'videos',
  edit: null,
  language: 'en',
  channel: 'Ada’s channel',
  duration: 1312,
  thumbnail: null,
  error: null,
  size: 48_000_000,
};

const SEEDS = [
  {
    ...stored,
    id: 'talk',
    url: 'https://vimeo.com/76979871',
    title: 'A talk worth watching',
    state: 'ready' as const,
    progress: 1,
    file: 'videos/talk/video.mp4',
    savedAt: 2,
    readyAt: 3,
  },
  {
    ...stored,
    id: 'trip',
    url: 'https://vimeo.com/11',
    title: 'The trip',
    state: 'failed' as const,
    progress: 0,
    error: 'Video unavailable',
    file: null,
    size: null,
    savedAt: 1,
    readyAt: null,
  },
];

const ABROAD = [
  {
    ...stored,
    id: 'abroad',
    url: 'https://vimeo.com/44',
    title: 'Ein Vortrag',
    state: 'ready' as const,
    progress: 1,
    file: 'videos/abroad/video.mp4',
    language: 'de',
    savedAt: 0,
    readyAt: 1,
  },
];

export const serverOn = (
  computer: string,
  knobs: Tools = tools(),
  seeds: ReadonlyArray<(typeof SEEDS)[number]> = SEEDS,
) =>
  ServerPlugin.test(
    VideoPlugin,
    videoServer(
      Layer.merge(
        fakeTools(knobs),
        computer === 'ada'
          ? Layer.effectDiscard(
              Effect.forEach(seeds, (seed) =>
                Effect.orDie(videosTable.entities.videos.insert(seed)),
              ),
            )
          : Layer.empty,
      ),
    ),
    { computer },
  ).pipe(Effect.orDie);

const edited =
  (state: SubscriptionRef.SubscriptionRef<World>, computer: string) =>
  (edit: (world: World) => World) =>
    Effect.flatMap(SubscriptionRef.get(state), (now) =>
      now.computers.some(({ id }) => id === computer)
        ? SubscriptionRef.set(state, edit(now))
        : Effect.fail(`no Computer ${computer}`),
    );

const Named = Schema.Struct({ computer: Schema.String });

const Nothing = Schema.Struct({});

const trimmed =
  (state: SubscriptionRef.SubscriptionRef<World>) =>
  (change: Partial<World['trimming']>) =>
    SubscriptionRef.update(state, (now) => ({
      ...now,
      trimming: { ...now.trimming, ...change },
    }));

const following = (knobs: Tools, now: World['trimming']) =>
  Effect.gen(function* () {
    knobs.claude = now.claudeAway
      ? 'Claude Code is not signed in on this Computer.'
      : null;
    knobs.cutFails = now.cutFails;
    knobs.speech = now.speechFails;
    if (now.speechFails !== null) knobs.modelReady = false;
    if (now.held && knobs.cutting === null)
      knobs.cutting = yield* Deferred.make<void>();
    if (!now.held && knobs.cutting !== null) {
      yield* Deferred.succeed(knobs.cutting, undefined);
      knobs.cutting = null;
    }
  });

const silenced = (
  state: SubscriptionRef.SubscriptionRef<World>,
  computer: string,
  answering: Layer.Layer<never>,
) =>
  Layer.unwrap(
    Effect.map(SubscriptionRef.get(state), ({ silent }) =>
      silent.includes(computer)
        ? Layer.effectContext(Effect.fail(`${computer} stopped answering`))
        : answering,
    ),
  );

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

export const computers = Fake.make({
  name: 'computers',
  state: World,
  initial: {
    computers: COMPUTERS,
    silent: [],
    shared: [],
    taken: [],
    trimming: {
      claudeAway: false,
      held: false,
      cutFails: null,
      speechFails: null,
    },
  },
  controls: {
    LinkShared: Fake.control(
      World,
      Schema.Struct({ url: Schema.String }).annotate({
        description:
          'Another app on the phone shares a link, and the Hub gives it to Video',
      }),
      ({ url }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          shared: [
            ...now.shared,
            { id: `link-${now.shared.length + 1}`, url, at: 0 },
          ],
        })),
    ),
    PluginTurnedOff: Fake.control(World, Named, ({ computer }, state) =>
      edited(
        state,
        computer,
      )((now) => ({
        ...now,
        computers: now.computers.filter(({ id }) => id !== computer),
      })),
    ),
    ClaudeGoesAway: Fake.control(World, Nothing, (_, state) =>
      trimmed(state)({ claudeAway: true }),
    ),
    TrimHolds: Fake.control(World, Nothing, (_, state) =>
      trimmed(state)({ held: true }),
    ),
    TrimGoesOn: Fake.control(World, Nothing, (_, state) =>
      trimmed(state)({ held: false }),
    ),
    CuttingFails: Fake.control(
      World,
      Schema.Struct({ why: Schema.String }),
      ({ why }, state) => trimmed(state)({ cutFails: why }),
    ),
    SpeechModelUnreachable: Fake.control(World, Nothing, (_, state) =>
      trimmed(state)({ speechFails: 'Could not reach huggingface.co' }),
    ),
    ComputerGoesAway: Fake.control(World, Named, ({ computer }, state) =>
      edited(
        state,
        computer,
      )((now) => ({
        ...now,
        computers: now.computers.map((each) =>
          each.id === computer ? { ...each, online: false } : each,
        ),
      })),
    ),
    ComputerStopsAnswering: Fake.control(World, Named, ({ computer }, state) =>
      edited(
        state,
        computer,
      )((now) => ({ ...now, silent: [...now.silent, computer] })),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const protocols = new Map<string, Layer.Layer<never>>();
        const knobs = tools();
        yield* Effect.forkScoped(
          Stream.runForEach(
            Stream.changesWith(
              Stream.map(SubscriptionRef.changes(state), (now) => now.trimming),
              (a, b) => JSON.stringify(a) === JSON.stringify(b),
            ),
            (now) => following(knobs, now),
          ),
        );
        for (const { id } of COMPUTERS)
          protocols.set(
            id,
            (yield* serverOn(id, id === 'ada' ? knobs : tools(), [
              ...SEEDS,
              ...ABROAD,
            ])).protocol as Layer.Layer<never>,
          );
        return Plugin.layer({
          replicas: [VideoReplica],
          phone: phoneOf(state),
          transport: Transports.fake({
            session: SubscriptionRef.changes(state).pipe(
              Stream.map((now) => ({
                account: 'test',
                computers: now.computers,
              })),
              Stream.changesWith(
                (a, b) => JSON.stringify(a) === JSON.stringify(b),
              ),
            ),
            protocol: (computer) =>
              silenced(
                state,
                computer,
                protocols.get(computer) ??
                  Layer.effectContext(Effect.die(computer)),
              ) as never,
          }),
        });
      }),
    ),
});

const Copies = Schema.Array(Copy);

export const device = Fake.make({
  name: 'device',
  state: Copies,
  initial: [],
  controls: {},
  layer: (state) => fakeOffline(state) as Layer.Layer<Offline>,
});

const Asked = Schema.NullOr(Schema.String);

export const address = Fake.make({
  name: 'address',
  state: Asked,
  initial: null,
  controls: {
    OpenedWithLink: Fake.control(
      Asked,
      Schema.Struct({ url: Schema.String }),
      ({ url }, state) => SubscriptionRef.set(state, url),
    ),
  },
  layer: (state) => fakeAddress(state) as Layer.Layer<Address>,
});
