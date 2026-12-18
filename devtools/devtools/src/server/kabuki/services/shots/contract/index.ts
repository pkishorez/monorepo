import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';

import type {
  NamedStory,
  Run,
  ShotEvent,
  ShotSize,
} from '../../../../rpc/contract/index.js';

export class ShotsRefused extends Data.TaggedError('ShotsRefused')<{
  readonly message: string;
}> {}

export class Shots extends Context.Service<Shots, ShotsShape>()(
  'FakeApps/service/Shots',
) {}

export interface Wanted {
  readonly url: string;
  readonly folder: string;
  readonly sizes: ReadonlyArray<ShotSize>;
  readonly story: string | undefined;
  readonly alone: boolean;
  readonly atOnce: number | undefined;
  readonly scale: number | undefined;
}

export interface ShotsShape {
  readonly stories: (app: {
    readonly url: string;
  }) => Effect.Effect<ReadonlyArray<NamedStory>, ShotsRefused>;
  readonly take: (wanted: Wanted) => Stream.Stream<ShotEvent, ShotsRefused>;
}

export type { NamedStory, Run, ShotEvent, ShotSize };
