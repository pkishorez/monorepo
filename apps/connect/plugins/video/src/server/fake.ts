import { type Duration, Layer } from 'effect';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { Plugin } from '@kestack/connect-plugin';
import { VideoPlugin } from '../contract/index.ts';
import { type SeedVideo, seedVideos } from './db/index.ts';
import { serveVideos } from './serve.ts';
import type { Claude } from './services/claude/contract/index.ts';
import { fakeClaude } from './services/claude/fake/index.ts';
import type { Disk } from './services/disk/contract/index.ts';
import { memoryDisk } from './services/disk/memory/index.ts';
import type { Media } from './services/media/contract/index.ts';
import { fakeMedia } from './services/media/fake/index.ts';
import type { Speech } from './services/speech/contract/index.ts';
import { fakeSpeech } from './services/speech/fake/index.ts';
import type { YouTube } from './services/youtube/contract/index.ts';
import { fakeYouTube } from './services/youtube/fake/index.ts';

export { memoryDisk } from './services/disk/memory/index.ts';

export type Program = 'ffmpeg' | 'ffprobe' | 'yt-dlp' | 'claude';

export interface FakeOptions {
  readonly beat?: Duration.Input;
  readonly disk?: Layer.Layer<Disk>;
  readonly missing?: ReadonlyArray<Program>;
  readonly cookies?: boolean;
  readonly speechInstalled?: boolean;
}

const BEAT = '150 millis';

const FAKE_SECONDS = 40;

const fakesAt = (beat: Duration.Input) =>
  [
    fakeYouTube(beat, FAKE_SECONDS),
    fakeMedia(beat, FAKE_SECONDS),
    fakeClaude(beat),
    fakeSpeech(beat),
  ] as const;

export const fakeWorld = (options: FakeOptions = {}) => {
  const missing = options.missing ?? [];
  const installed = (program: Program) => !missing.includes(program);
  const speech = options.speechInstalled ?? false;
  return FakeWorld.make(fakesAt(options.beat ?? BEAT), {
    start: {
      'video.youtube': {
        installed: installed('yt-dlp'),
        cookies: options.cookies ?? false,
        refuses: false,
      },
      'video.media': {
        ffmpeg: installed('ffmpeg'),
        ffprobe: installed('ffprobe'),
      },
      'video.claude': { installed: installed('claude') },
      'video.speech': { runtime: speech, model: speech, offline: false },
    },
  });
};

export const fakeEdges = (options: FakeOptions = {}) =>
  fakeWorld(options).layer.pipe(
    Layer.provideMerge(options.disk ?? memoryDisk()),
  );

const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export const FAKE_SEEDS: ReadonlyArray<SeedVideo> = [
  { url: watch('seedDone001'), strength: 'normal', state: 'done' },
  { url: watch('seedStop001'), strength: 'heavy', state: 'stopped' },
  {
    url: watch('seedFail001'),
    strength: 'light',
    state: 'failed',
    failure:
      "yt-dlp could not download the video.\nERROR: [youtube] seedFail001: Sign in to confirm you're not a bot\nYouTube wants a signed-in browser: let yt-dlp use your browser's cookies from the video Plugin's Setup, then resume.",
  },
  { url: watch('riverValley'), strength: 'normal', state: 'running' },
  { url: watch('glacierU001'), strength: 'light', state: 'queued' },
];

export interface FakeServerOptions extends FakeOptions {
  readonly seeds?: ReadonlyArray<SeedVideo>;
}

export const fakeServerWith = (options: FakeServerOptions = {}) =>
  Plugin.server(
    VideoPlugin,
    serveVideos(fakeEdges(options), seedVideos(options.seeds ?? FAKE_SEEDS)),
  );

export const fakeServer = fakeServerWith();

const disk = memoryDisk();

const onDisk = <Name extends string, S, Out, E>(
  fake: Fake<Name, S, Out, E, Disk>,
): Fake<Name, S, Out, E, never> =>
  Fake.make({
    ...fake,
    layer: (state) => fake.layer(state).pipe(Layer.provide(disk)),
  });

const [youtube, media, claude, speech] = fakesAt(BEAT);

export const fakes = [onDisk(youtube), onDisk(media), claude, speech] as const;

export const fakeServerOver = (
  services: Layer.Layer<YouTube | Media | Claude | Speech>,
) =>
  Plugin.server(
    VideoPlugin,
    serveVideos(Layer.merge(services, disk), seedVideos(FAKE_SEEDS)),
  );

export type { SeedVideo } from './db/index.ts';
