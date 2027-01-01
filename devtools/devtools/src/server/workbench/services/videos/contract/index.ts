import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class VideoFailed extends Data.TaggedError('VideoFailed')<{
  readonly message: string;
}> {}

export class Videos extends Context.Service<Videos, VideosCalls>()(
  'Workbench/server/Videos',
) {}

export interface VideosCalls {
  readonly record: (asked: VideoAsked) => Effect.Effect<Video, VideoFailed>;
}

export type VideoSize = 'phone' | 'desktop';

export interface VideoAsked {
  readonly address: string;
  readonly file: string;
  readonly story: ReadonlyArray<string>;
  readonly size: VideoSize;
  readonly hasSound: boolean;
  readonly builtAt: number;
}

export interface Video {
  readonly file: string;
  readonly seconds: number;
  readonly problem: string | null;
}
