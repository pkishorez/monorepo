import { Context, type Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type {
  Line,
  NotReady,
  NotYouTube,
  Strength,
  Summary,
  Transcript,
  Video,
  VideoExists,
  VideoListing,
  VideoNotFound,
  VideoState,
} from '../../../../plugin.ts';

export class Videos extends Context.Service<Videos, VideosService>()(
  'Video/server/Videos',
) {}

export interface SeedVideo {
  readonly url: string;
  readonly strength: Strength;
  readonly state: VideoState;
  readonly failure?: string;
}

export interface VideosService {
  readonly create: (
    url: string,
    strength: Strength,
  ) => Effect.Effect<Entity<Video>, NotYouTube | VideoExists>;
  readonly createListed: (
    url: string,
    strength: Strength,
  ) => Effect.Effect<VideoListing, NotYouTube | VideoExists>;
  readonly list: Effect.Effect<ReadonlyArray<VideoListing>>;
  readonly summary: (id: string) => Effect.Effect<
    {
      readonly id: string;
      readonly title: string | null;
      readonly summary: Summary;
    },
    VideoNotFound | NotReady
  >;
  readonly transcript: (
    id: string,
    which: keyof Transcript,
  ) => Effect.Effect<
    {
      readonly id: string;
      readonly title: string | null;
      readonly lines: ReadonlyArray<Line>;
    },
    VideoNotFound | NotReady
  >;
  readonly seed: (
    seeds: ReadonlyArray<SeedVideo>,
  ) => Effect.Effect<void, NotYouTube | VideoExists>;
}
