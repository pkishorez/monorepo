import { Plugin } from '@kestack/connect-plugin';
import { type FakeOptions, fakeEdges } from './edges/fake.ts';
import { VideoPlugin } from './plugin.ts';
import { type SeedVideo, serveVideos } from './videos/index.ts';

export { memoryDisk } from './edges/disk/fake.ts';
export { fakeEdges } from './edges/fake.ts';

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
export type { FakeOptions } from './edges/fake.ts';
export type { SeedVideo } from './videos/index.ts';
