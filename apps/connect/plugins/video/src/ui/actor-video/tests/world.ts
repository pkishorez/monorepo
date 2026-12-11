import {
  Deferred,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { fakeConnect, Plugin } from '@kestack/connect-plugin/ui';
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

const World = Schema.Struct({ ...fakeConnect.fields, trimming: Trimming });

type World = typeof World.Type;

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

export const connect = Fake.make({
  name: 'connect',
  state: World,
  initial: {
    ...fakeConnect.initial,
    trimming: {
      claudeAway: false,
      held: false,
      cutFails: null,
      speechFails: null,
    },
  },
  controls: {
    ...fakeConnect.controls(World),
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
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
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
        const given = yield* fakeConnect.serving(state, (computer) =>
          Effect.map(
            serverOn(computer, computer === 'ada' ? knobs : tools(), [
              ...SEEDS,
              ...ABROAD,
            ]),
            ({ protocol }) => protocol,
          ),
        );
        return Plugin.layer({ replicas: [VideoReplica], ...given });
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
