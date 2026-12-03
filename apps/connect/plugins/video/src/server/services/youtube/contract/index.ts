import { Context, type Effect } from 'effect';
import type { EdgeFailed } from '../../programs/contract/index.ts';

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
  }
>()('Video/server/YouTube') {}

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
