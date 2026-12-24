import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { ChangeFeed } from '@kestack/connect-sdk/server';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Video, VideoRow } from '../../../rpc/library/contract/index.ts';

export class ShelfFailed extends Data.TaggedError('ShelfFailed')<{
  readonly why: string;
}> {}

export class Shelf extends Context.Service<
  Shelf,
  {
    readonly videos: Effect.Effect<ReadonlyArray<VideoRow>, ShelfFailed>;
    readonly feed: ChangeFeed<Video, ShelfFailed, never>;
    readonly get: (
      videoId: string,
    ) => Effect.Effect<Entity<Video>, ShelfFailed>;
    readonly keep: (
      row: VideoRow,
      write: 'Insert' | 'Update',
    ) => Effect.Effect<void, ShelfFailed>;
    readonly remove: (videoId: string) => Effect.Effect<void, ShelfFailed>;
  }
>()('Library/server/Shelf') {}
