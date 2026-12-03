import { type Duration, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { VideoPlugin } from '../plugin.ts';
import { serveVideos } from './serve.ts';
import { fakeClaude } from './services/claude/fake/index.ts';
import type { Disk } from './services/disk/contract/index.ts';
import { memoryDisk } from './services/disk/fake/index.ts';
import type { Tool } from './services/machine/contract/index.ts';
import { fakeMachine } from './services/machine/fake/index.ts';
import { fakeMedia } from './services/media/fake/index.ts';
import { fakeSpeech } from './services/speech/fake/index.ts';
import type { SeedVideo } from './services/videos/contract/index.ts';
import { fakeYouTube } from './services/youtube/fake/index.ts';

export { memoryDisk } from './services/disk/fake/index.ts';

export interface FakeOptions {
  readonly beat?: Duration.Input;
  readonly disk?: Layer.Layer<Disk>;
  readonly missing?: ReadonlyArray<Tool>;
  readonly cookies?: boolean;
  readonly speechInstalled?: boolean;
}

const BEAT = '150 millis';

const FAKE_SECONDS = 40;

const INSTANT = /seed[A-Z][a-z]{3}\d{3}/;

const paceOf =
  (beat: Duration.Input) =>
  (key: string): Duration.Input =>
    INSTANT.test(key) ? 0 : beat;

export const fakeEdges = (options: FakeOptions = {}) => {
  const beat = options.beat ?? BEAT;
  const pace = paceOf(beat);
  return Layer.mergeAll(
    fakeYouTube(pace, FAKE_SECONDS),
    fakeMedia(pace, FAKE_SECONDS),
    fakeClaude(pace),
    fakeSpeech(beat, options.speechInstalled ?? false),
    fakeMachine(beat, options.missing ?? [], options.cookies ?? false),
  ).pipe(Layer.provideMerge(options.disk ?? memoryDisk()));
};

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
    serveVideos(fakeEdges(options), { seeds: options.seeds ?? FAKE_SEEDS }),
  );

export const fakeServer = fakeServerWith();
export type { SeedVideo } from './services/videos/contract/index.ts';
