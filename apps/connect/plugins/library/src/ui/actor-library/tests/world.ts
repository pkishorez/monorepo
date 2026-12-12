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
import { LibraryPlugin } from '../../../plugin.ts';
import { libraryServer } from '../../../server/index.ts';
import { libraryTable } from '../../../tables.ts';
import { fakeTools, type Tools, tools } from '../../../tests/fakes.ts';
import type { Address } from '../../services/address/contract/index.ts';
import { fakeAddress } from '../../services/address/fake/index.ts';
import type { Offline } from '../../services/offline/contract/index.ts';
import { emptyDevice, fakeOffline } from '../../services/offline/fake/index.ts';
import { LibraryReplica } from '../index.ts';
import { Copy } from '../logic/shared/shape.ts';

const Knobs = Schema.Struct({
  claudeAway: Schema.Boolean,
  downloadsHeld: Schema.Boolean,
  cuttingHeld: Schema.Boolean,
  cutFails: Schema.NullOr(Schema.String),
  speechFails: Schema.NullOr(Schema.String),
  pagesFail: Schema.NullOr(Schema.String),
});

const World = Schema.Struct({ ...fakeConnect.fields, knobs: Knobs });

type World = typeof World.Type;

const stored = {
  list: 'items',
  about: '',
  picture: null,
  want: 'ready' as 'ready' | 'summary' | 'download',
  framed: false,
  next: true,
  folder: null,
  watched: 0,
  progress: 1,
  state: 'ready' as 'ready' | 'failed',
  error: null as string | null,
  readyAt: 1 as number | null,
  duration: null as number | null,
  language: null as string | null,
  file: null as string | null,
  size: null as number | null,
  edit: null,
};

const video = {
  ...stored,
  kind: 'video' as const,
  want: 'download' as const,
  source: 'Ada’s channel',
  duration: 1312,
  language: 'en',
  size: 48_000_000,
};

const bookmark = { ...stored, kind: 'bookmark' as const, framed: true };

interface Seed extends Omit<typeof stored, 'folder' | 'picture'> {
  readonly folder: string | null;
  readonly picture: string | null;
  readonly id: string;
  readonly kind: 'video' | 'bookmark';
  readonly url: string;
  readonly title: string;
  readonly source: string;
  readonly savedAt: number;
  readonly placedAt: number;
}

const at = (time: number) => ({ savedAt: time, placedAt: time });

export const SEEDS: Readonly<Record<string, ReadonlyArray<Seed>>> = {
  ada: [
    {
      ...video,
      ...at(9),
      id: 'talk',
      url: 'https://vimeo.com/76979871',
      title: 'A talk worth watching',
      file: 'items/talk/video.mp4',
    },
    {
      ...video,
      ...at(8),
      id: 'trip',
      url: 'https://vimeo.com/11',
      title: 'The trip',
      state: 'failed',
      progress: 0,
      error: 'Video unavailable',
      readyAt: null,
      size: null,
    },
    {
      ...bookmark,
      ...at(7),
      id: 'essay',
      url: 'https://essays.example.com/on-quiet',
      title: 'On quiet, and why it is hard to keep',
      source: 'essays.example.com',
      about: 'A short essay on keeping a quiet hour in every day.',
      next: false,
      folder: 'Trips',
    },
    {
      ...video,
      ...at(6),
      id: 'abroad',
      url: 'https://vimeo.com/44',
      title: 'Ein Vortrag',
      language: 'de',
      next: false,
      file: 'items/abroad/video.mp4',
    },
  ],
  studio: [
    {
      ...video,
      ...at(5),
      id: 'lake',
      url: 'https://vimeo.com/55',
      title: 'Around the lake by bike',
      source: 'Slow Roads',
      next: false,
      folder: 'trips',
      file: 'items/lake/video.mp4',
    },
    {
      ...bookmark,
      ...at(4),
      id: 'knots',
      url: 'https://knots.example.com/five',
      title: 'Five knots worth knowing',
      source: 'knots.example.com',
      about: 'Five knots, and when each one holds.',
      folder: 'Hands',
    },
  ],
};

export const serverOn = (computer: string, knobs: Tools = tools()) =>
  ServerPlugin.test(
    LibraryPlugin,
    libraryServer(
      Layer.merge(
        fakeTools(knobs),
        Layer.effectDiscard(
          Effect.forEach(SEEDS[computer] ?? [], (seed) =>
            Effect.orDie(libraryTable.entities.items.insert(seed)),
          ),
        ),
      ),
    ),
    { computer },
  ).pipe(Effect.orDie);

const Nothing = Schema.Struct({});

const turned =
  (state: SubscriptionRef.SubscriptionRef<World>) =>
  (change: Partial<World['knobs']>) =>
    SubscriptionRef.update(state, (now) => ({
      ...now,
      knobs: { ...now.knobs, ...change },
    }));

const held = (
  now: boolean,
  before: Deferred.Deferred<void> | null,
): Effect.Effect<Deferred.Deferred<void> | null> => {
  if (now)
    return before === null ? Deferred.make<void>() : Effect.succeed(before);
  return before === null
    ? Effect.succeed(null)
    : Effect.as(Deferred.succeed(before, undefined), null);
};

const following = (knobs: Tools, now: World['knobs']) =>
  Effect.gen(function* () {
    knobs.claude = now.claudeAway
      ? 'Claude Code is not signed in on this Computer.'
      : null;
    knobs.cutFails = now.cutFails;
    knobs.speech = now.speechFails;
    knobs.pages = now.pagesFail;
    if (now.speechFails !== null) knobs.modelReady = false;
    knobs.held = yield* held(now.downloadsHeld, knobs.held);
    knobs.cutting = yield* held(now.cuttingHeld, knobs.cutting);
  });

export const connect = Fake.make({
  name: 'connect',
  state: World,
  initial: {
    ...fakeConnect.initial,
    knobs: {
      claudeAway: false,
      downloadsHeld: false,
      cuttingHeld: false,
      cutFails: null,
      speechFails: null,
      pagesFail: null,
    },
  },
  controls: {
    ...fakeConnect.controls(World),
    ClaudeGoesAway: Fake.control(World, Nothing, (_, state) =>
      turned(state)({ claudeAway: true }),
    ),
    ClaudeComesBack: Fake.control(World, Nothing, (_, state) =>
      turned(state)({ claudeAway: false }),
    ),
    DownloadsHold: Fake.control(World, Nothing, (_, state) =>
      turned(state)({ downloadsHeld: true }),
    ),
    DownloadsGoOn: Fake.control(World, Nothing, (_, state) =>
      turned(state)({ downloadsHeld: false }),
    ),
    CuttingHolds: Fake.control(World, Nothing, (_, state) =>
      turned(state)({ cuttingHeld: true }),
    ),
    CuttingGoesOn: Fake.control(World, Nothing, (_, state) =>
      turned(state)({ cuttingHeld: false }),
    ),
    CuttingFails: Fake.control(
      World,
      Schema.Struct({ why: Schema.String }),
      ({ why }, state) => turned(state)({ cutFails: why }),
    ),
    WebUnreachable: Fake.control(World, Nothing, (_, state) =>
      turned(state)({
        pagesFail: 'Its page couldn’t be reached. Try it again.',
      }),
    ),
    WebComesBack: Fake.control(World, Nothing, (_, state) =>
      turned(state)({ pagesFail: null }),
    ),
    SpeechModelUnreachable: Fake.control(World, Nothing, (_, state) =>
      turned(state)({ speechFails: 'Could not reach huggingface.co' }),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const knobs = tools();
        yield* Effect.forkScoped(
          Stream.runForEach(
            Stream.changesWith(
              Stream.map(SubscriptionRef.changes(state), (now) => now.knobs),
              (a, b) => JSON.stringify(a) === JSON.stringify(b),
            ),
            (now) => following(knobs, now),
          ),
        );
        const given = yield* fakeConnect.serving(state, (computer) =>
          Effect.map(
            serverOn(computer, computer === 'ada' ? knobs : tools()),
            ({ protocol }) => protocol,
          ),
        );
        return Plugin.layer({ replicas: [LibraryReplica], ...given });
      }),
    ),
});

const Device = Schema.Struct({
  copies: Schema.Array(Copy),
  full: Schema.Boolean,
  lost: Schema.Array(Schema.String),
});

export const device = Fake.make({
  name: 'device',
  state: Device,
  initial: emptyDevice,
  controls: {
    StorageIsFull: Fake.control(Device, Nothing, (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, full: true })),
    ),
    KeptVideosAreLost: Fake.control(Device, Nothing, (_, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        lost: now.copies.map(({ key }) => key),
      })),
    ),
  },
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
