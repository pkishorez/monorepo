import { Context, type Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type {
  Clip,
  ClipFailed,
  NotReady,
  Video,
  VideoNotFound,
  VideoState,
} from '../../../../plugin.ts';
import type { Claude } from '../../claude/contract/index.ts';
import type { Disk } from '../../disk/contract/index.ts';
import type { Machine } from '../../machine/contract/index.ts';
import type { Media } from '../../media/contract/index.ts';
import type { Speech } from '../../speech/contract/index.ts';
import type { YouTube } from '../../youtube/contract/index.ts';

export class Jobs extends Context.Service<Jobs, JobsService>()(
  'Video/server/Jobs',
) {}

export type Edges = Disk | YouTube | Media | Claude | Speech | Machine;

export interface Seed {
  readonly id: string;
  readonly state: VideoState;
  readonly failure?: string;
}

export interface JobsService {
  readonly start: (id: string) => Effect.Effect<void>;
  readonly stop: (id: string) => Effect.Effect<Entity<Video>, VideoNotFound>;
  readonly resume: (id: string) => Effect.Effect<Entity<Video>, VideoNotFound>;
  readonly remove: (id: string) => Effect.Effect<void, VideoNotFound>;
  readonly clip: (
    id: string,
    n: number,
  ) => Effect.Effect<Clip, VideoNotFound | NotReady | ClipFailed>;
  readonly seed: (seed: Seed) => Effect.Effect<void>;
}
