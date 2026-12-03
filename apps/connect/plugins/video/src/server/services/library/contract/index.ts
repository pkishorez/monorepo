import { Context, type Effect, type Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type {
  Detail,
  LogLine,
  Video,
  VideoNotFound,
} from '../../../../plugin.ts';

export class Library extends Context.Service<Library, LibraryService>()(
  'Video/server/Library',
) {}

export type VideoPatch = Partial<Omit<Video, 'id' | 'createdAt'>>;

export type DetailPatch = Partial<Omit<Detail, 'id' | 'updatedAt'>>;

export interface LibraryService {
  readonly videos: (
    after: Entity<Video> | null,
  ) => Stream.Stream<ReadonlyArray<Entity<Video>>>;
  readonly detail: (
    id: string,
    after: Entity<Detail> | null,
  ) => Stream.Stream<ReadonlyArray<Entity<Detail>>>;
  readonly detailNow: (id: string) => Effect.Effect<Detail | null>;
  readonly setDetail: (id: string, patch: DetailPatch) => Effect.Effect<void>;
  readonly log: (
    id: string,
    after: Entity<LogLine> | null,
  ) => Stream.Stream<ReadonlyArray<Entity<LogLine>>>;
  readonly all: Effect.Effect<ReadonlyArray<Video>>;
  readonly found: (id: string) => Effect.Effect<Video | null>;
  readonly get: (id: string) => Effect.Effect<Video, VideoNotFound>;
  readonly entity: (id: string) => Effect.Effect<Entity<Video>, VideoNotFound>;
  readonly create: (video: Video) => Effect.Effect<Entity<Video>>;
  readonly update: (
    id: string,
    change: (video: Video) => VideoPatch,
  ) => Effect.Effect<Entity<Video>, VideoNotFound>;
  readonly say: (
    id: string,
    step: string,
    text: string,
    label?: string | null,
  ) => Effect.Effect<void>;
  readonly remove: (id: string) => Effect.Effect<void>;
}
