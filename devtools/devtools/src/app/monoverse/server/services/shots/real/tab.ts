import { Data } from 'effect';
import type { Effect, Scope } from 'effect';
import type {
  ListedStory,
  Report,
  StoryRefused,
} from '@kestack/devtools-kabuki/devtools';

import type { ShotSize } from '../../../rpc/shots/contract/index.js';
import type { ShotsRefused } from '../contract/index.js';

export class TabLost extends Data.TaggedError('TabLost')<{
  readonly message: string;
}> {}

export interface Tab {
  readonly stories: Effect.Effect<ReadonlyArray<ListedStory>, TabLost>;
  readonly play: (id: string) => Effect.Effect<Report, StoryRefused | TabLost>;
  readonly settled: Effect.Effect<void, TabLost>;
  readonly picture: Effect.Effect<Uint8Array, TabLost>;
  readonly drop: Effect.Effect<void>;
}

export interface Tabs {
  readonly open: (
    size: ShotSize,
  ) => Effect.Effect<Tab, ShotsRefused, Scope.Scope>;
}
