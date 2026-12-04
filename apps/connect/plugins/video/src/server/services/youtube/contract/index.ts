import { Context, type Effect } from 'effect';
import type { Browser } from '../../../../contract/index.ts';
import { type EdgeFailed, Missing } from '../../programs/contract/index.ts';

export class YouTube extends Context.Service<
  YouTube,
  {
    readonly info: (url: string) => Effect.Effect<Info, EdgeFailed>;
    readonly download: (
      input: DownloadInput,
    ) => Effect.Effect<string, EdgeFailed>;
    readonly thumbnail: (
      url: string,
      out: string,
    ) => Effect.Effect<void, EdgeFailed>;
    readonly ready: Effect.Effect<void, Missing>;
    readonly cookies: Effect.Effect<Cookies>;
    readonly useCookies: (
      browser: Browser,
    ) => Effect.Effect<string, EdgeFailed>;
  }
>()('Video/server/YouTube') {
  static readonly missing = new Missing({
    message: 'yt-dlp is not installed on this computer.',
    instruction: 'Install it with `brew install yt-dlp`, then retry.',
    command: 'brew install yt-dlp',
  });
}

export interface Cookies {
  readonly configured: boolean;
  readonly file: string | null;
  readonly browsers: ReadonlyArray<Browser>;
}

export interface Chapter {
  readonly title: string;
  readonly start: number;
  readonly end: number;
}

export interface Info {
  readonly id: string;
  readonly title: string;
  readonly channel: string;
  readonly duration: number;
  readonly description: string;
  readonly chapters: ReadonlyArray<Chapter>;
  readonly live: boolean;
  readonly thumbnails: ReadonlyArray<string>;
  readonly height: number | null;
  readonly format: string | null;
  readonly parts: ReadonlyArray<number | null>;
}

export interface Started {
  readonly what: 'sound' | 'picture' | 'video';
  readonly bytes: number | null;
}

export interface DownloadInput {
  readonly url: string;
  readonly format: string | null;
  readonly parts: ReadonlyArray<number | null>;
  readonly folder: string;
  readonly progress: (
    fraction: number,
    started: Started | null,
  ) => Effect.Effect<void>;
}
