import { Data } from 'effect';
import type { Effect, Scope } from 'effect';
import type {
  ListedStory,
  Report,
  StoryRefused,
} from '@kestack/devtools-kabuki/devtools';

export const SIZES = ['mobile', 'desktop'] as const;
export type Size = (typeof SIZES)[number];

export class ShotsRefused extends Data.TaggedError('ShotsRefused')<{
  readonly message: string;
}> {}

export class TabLost extends Data.TaggedError('TabLost')<{
  readonly message: string;
}> {}

export interface Tab {
  readonly stories: Effect.Effect<ReadonlyArray<ListedStory>, TabLost>;
  readonly play: (id: string) => Effect.Effect<Report, StoryRefused | TabLost>;
  readonly picture: Effect.Effect<Uint8Array, TabLost>;
}

export interface Tabs {
  readonly open: (size: Size) => Effect.Effect<Tab, ShotsRefused, Scope.Scope>;
}
