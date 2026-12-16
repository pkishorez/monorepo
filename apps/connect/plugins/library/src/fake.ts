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
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { LibraryPlugin } from './plugin.ts';
import { libraryServer } from './server/index.ts';
import { fakeDownloader } from './server/services/downloader/fake/index.ts';
import type { Word } from './server/services/ears/contract/index.ts';
import { fakeEars } from './server/services/ears/fake/index.ts';
import { fakeJudge } from './server/services/judge/fake/index.ts';
import { fakePages } from './server/services/pages/fake/index.ts';
import type { Tool } from './server/services/setup/contract/index.ts';
import { fakeSetup } from './server/services/setup/fake/index.ts';
import { fakeWorkshop } from './server/services/workshop/fake/index.ts';
import { libraryTable } from './tables.ts';
import { Items } from './ui/replica/index.ts';
import { stories } from './ui/actor-library/stories/index.ts';
import { fakeAddress } from './ui/services/address/fake/index.ts';
import { emptyDevice, fakeOffline } from './ui/services/offline/fake/index.ts';

export interface Tools {
  missing: ReadonlyArray<Tool>;
  failing: ReadonlyMap<string, string>;
  held: Deferred.Deferred<void> | null;
  readonly asked: Array<string>;
  languages: ReadonlyMap<string, string>;
  modelReady: boolean;
  speech: string | null;
  claude: string | null;
  cutting: Deferred.Deferred<void> | null;
  cutFails: string | null;
  silent: boolean;
  noSound: boolean;
  tight: boolean;
  summing: Deferred.Deferred<void> | null;
  breaks: boolean;
  readonly prompts: Array<string>;
  readonly rendered: Array<{ readonly file: string; readonly kept: number }>;
  pages: string | null;
}

export const tools = (given: Partial<Tools> = {}): Tools => ({
  missing: [],
  failing: new Map(),
  held: null,
  asked: [],
  languages: new Map(),
  modelReady: true,
  speech: null,
  claude: null,
  cutting: null,
  cutFails: null,
  silent: false,
  noSound: false,
  tight: false,
  summing: null,
  breaks: false,
  prompts: [],
  rendered: [],
  pages: null,
  ...given,
});

const SCRIPT = [
  'Welcome to the talk about trimming videos.',
  'Um today we look at how pauses get shorter.',
  'This part is brought to you by our sponsor, a tidy VPN.',
  'Use the code TALK for a month free.',
  'Uh so pauses shrink but breaths stay.',
  'That is the end, thanks for watching.',
];

const WORD = 0.32;
const SPACE = 0.08;
const PAUSE = 1.6;
const LEAD = 1;

const spoken = (script: ReadonlyArray<string>, pause: number) => {
  const words: Array<Word> = [];
  let at = LEAD;
  for (const sentence of script) {
    for (const text of sentence.split(' ')) {
      words.push({ text, start: at, end: at + WORD });
      at += WORD + SPACE;
    }
    at += pause;
  }
  return words;
};

export const TALK = spoken(SCRIPT, PAUSE);

const TIGHT_TALK = spoken(
  SCRIPT.filter((line) => !/sponsor|code TALK/.test(line)).map((line) =>
    line.replace(/^(Um|Uh) /, ''),
  ),
  0.5,
);

export const TALK_LENGTH = TALK.at(-1)!.end + LEAD;

const lengthOf = (talk: ReadonlyArray<Word>) => talk.at(-1)!.end + LEAD / 2;

export const fakeTools = (state: Tools) => {
  const talk = () => (state.tight ? TIGHT_TALK : TALK);
  return Layer.mergeAll(
    fakeDownloader(state),
    fakeSetup(state),
    fakePages(state),
    fakeWorkshop(state, {
      words: talk,
      length: () => (state.tight ? lengthOf(TIGHT_TALK) : TALK_LENGTH),
      full: TALK_LENGTH,
    }),
    fakeEars(state, talk),
    fakeJudge(state),
  );
};

const playable = (href: string) => {
  const [head, data] = href.split(',', 2);
  if (!href.startsWith('data:') || data === undefined) return href;
  const type = /^data:([^;]+)/.exec(head ?? '')?.[1] ?? 'video/mp4';
  const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type }));
};

const SAMPLE = playable(new URL('../dev/sample.mp4', import.meta.url).href);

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

const SEEDS: Readonly<Record<string, ReadonlyArray<Seed>>> = {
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
    libraryServer({
      tools: Layer.merge(
        fakeTools(knobs),
        Layer.effectDiscard(
          Effect.forEach(SEEDS[computer] ?? [], (seed) =>
            Effect.orDie(libraryTable.entities.items.insert(seed)),
          ),
        ),
      ),
    }),
    { computer },
  ).pipe(Effect.orDie);

const told = <F extends Schema.Struct.Fields>(fields: F, description: string) =>
  Schema.Struct(fields).annotate({ description });

const nothing = (description: string) => told({}, description);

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

const connect = Fake.make({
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
    ClaudeGoesAway: Fake.control(
      World,
      nothing(
        'Claude Code signs out on Ada-MacBook, so nothing there is summed up or cut by it',
      ),
      (_, state) => turned(state)({ claudeAway: true }),
    ),
    ClaudeComesBack: Fake.control(
      World,
      nothing('Claude Code is signed in on Ada-MacBook again'),
      (_, state) => turned(state)({ claudeAway: false }),
    ),
    DownloadsHold: Fake.control(
      World,
      nothing(
        'Downloads on Ada-MacBook take their time: each waits until they go on',
      ),
      (_, state) => turned(state)({ downloadsHeld: true }),
    ),
    DownloadsGoOn: Fake.control(
      World,
      nothing('Downloads on Ada-MacBook go on, and finish'),
      (_, state) => turned(state)({ downloadsHeld: false }),
    ),
    CuttingHolds: Fake.control(
      World,
      nothing(
        'Cutting a short version on Ada-MacBook takes its time: it waits until it goes on',
      ),
      (_, state) => turned(state)({ cuttingHeld: true }),
    ),
    CuttingGoesOn: Fake.control(
      World,
      nothing('Cutting on Ada-MacBook goes on'),
      (_, state) => turned(state)({ cuttingHeld: false }),
    ),
    CuttingFails: Fake.control(
      World,
      told(
        { why: Schema.String },
        'Each short version cut on Ada-MacBook from now on fails, saying why',
      ),
      ({ why }, state) => turned(state)({ cutFails: why }),
    ),
    WebUnreachable: Fake.control(
      World,
      nothing('Ada-MacBook can’t reach the web, so no page is read'),
      (_, state) =>
        turned(state)({
          pagesFail: 'Its page couldn’t be reached. Try it again.',
        }),
    ),
    WebComesBack: Fake.control(
      World,
      nothing('Ada-MacBook reaches the web again'),
      (_, state) => turned(state)({ pagesFail: null }),
    ),
    SpeechModelUnreachable: Fake.control(
      World,
      nothing('The speech model can’t be fetched, so nothing is heard'),
      (_, state) =>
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
        return Plugin.layer({ collections: [Items], ...given });
      }),
    ),
});

const Copy = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
  state: Schema.Literals(['keeping', 'kept']),
  progress: Schema.Finite,
  size: Schema.NullOr(Schema.Finite),
});

const Device = Schema.Struct({
  copies: Schema.Array(Copy),
  full: Schema.Boolean,
  lost: Schema.Array(Schema.String),
  unlinked: Schema.Boolean,
});

const device = Fake.make({
  name: 'device',
  state: Device,
  initial: emptyDevice,
  controls: {
    StorageIsFull: Fake.control(
      Device,
      nothing('This device has no room left to keep anything'),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, full: true })),
    ),
    KeptVideosAreLost: Fake.control(
      Device,
      nothing('This device loses what it kept, as after clearing its data'),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          lost: now.copies.map(({ key }) => key),
        })),
    ),
    LinksAreRefused: Fake.control(
      Device,
      nothing(
        'Connect gives this page no link to a video on its Computer, as when the Hub refuses it',
      ),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, unlinked: true })),
    ),
  },
  layer: (state) => fakeOffline(state, SAMPLE),
});

const Asked = Schema.NullOr(Schema.String);

const address = Fake.make({
  name: 'address',
  state: Asked,
  initial: null,
  controls: {
    OpenedWithLink: Fake.control(
      Asked,
      told(
        { url: Schema.String },
        'Library is opened from a link that asks it to save one',
      ),
      ({ url }, state) => SubscriptionRef.set(state, url),
    ),
  },
  layer: (state) => fakeAddress(state),
});

export const world = fakeConnect.withAgent(
  LibraryPlugin,
  FakeWorld.make([connect, device, address], { stories }),
);
