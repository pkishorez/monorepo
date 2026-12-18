import { Context, Data } from 'effect';
import type { Stream } from 'effect';

import type { Run, ShotSize } from '../../../rpc/contract/index.js';

export class ShotsRefused extends Data.TaggedError('ShotsRefused')<{
  readonly message: string;
}> {}

export class Shots extends Context.Service<Shots, ShotsShape>()(
  'Kabuki/server/Shots',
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

export interface Wanted {
  readonly url: string;
  readonly folder: string;
  readonly sizes: ReadonlyArray<ShotSize>;
  readonly story: string | undefined;
  readonly atOnce: number | undefined;
  readonly scale: number | undefined;
}

export interface ShotsShape {
  readonly take: (wanted: Wanted) => Stream.Stream<Happened, ShotsRefused>;
}

export type { Run, ShotSize } from '../../../rpc/contract/index.js';
