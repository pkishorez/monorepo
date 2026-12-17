import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';

import type { Run, ShotSize } from '../../../rpc/shots/contract/index.js';

export class ShotsRefused extends Data.TaggedError('ShotsRefused')<{
  readonly message: string;
}> {}

export class Shots extends Context.Service<Shots, ShotsShape>()(
  'Monoverse/server/Shots',
) {}

export interface NamedStory {
  readonly id: string;
  readonly name: string;
  readonly depth: number;
}

export type Happened =
  | {
      readonly _tag: 'Listed';
      readonly stories: ReadonlyArray<NamedStory>;
    }
  | {
      readonly _tag: 'Taken';
      readonly story: string;
      readonly size: ShotSize;
      readonly takenAt: number;
      readonly run: Run;
    }
  | {
      readonly _tag: 'Missed';
      readonly story: string;
      readonly size: ShotSize;
      readonly run: Run;
    };

export interface SavedStory extends NamedStory {
  readonly runs: Readonly<Record<ShotSize, Run | null>>;
  readonly takenAt: Readonly<Record<ShotSize, number | null>>;
}

export interface Saved {
  readonly url: string | null;
  readonly stories: ReadonlyArray<SavedStory>;
}

export interface Wanted {
  readonly url: string;
  readonly folder: string;
  readonly sizes: ReadonlyArray<ShotSize>;
  readonly story: string | undefined;
  readonly atOnce: number | undefined;
  readonly scale: number | undefined;
}

export interface ShotsShape {
  readonly saved: (folder: string) => Effect.Effect<Saved>;
  readonly take: (wanted: Wanted) => Stream.Stream<Happened, ShotsRefused>;
  readonly picture: (
    folder: string,
    size: ShotSize,
    story: string,
  ) => Effect.Effect<string | null>;
}
