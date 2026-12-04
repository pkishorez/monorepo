import { Context, type Effect, type Stream } from 'effect';
import type { Step, Video } from '../../../../../contract/index.ts';
import type {
  ClipOutcome,
  DetailPatch,
  VideoPatch,
} from '../../../logic/shared/index.ts';

export class Library extends Context.Service<Library, LibraryService>()(
  'Library/capability/Library',
) {}

export interface LibraryService {
  readonly queue: Stream.Stream<ReadonlyArray<string>>;
  readonly video: (id: string) => Effect.Effect<Video | null>;
  readonly update: (
    id: string,
    change: (video: Video) => VideoPatch | null,
  ) => Effect.Effect<void>;
  readonly say: (
    id: string,
    step: string,
    text: string,
    label?: string | null,
  ) => Effect.Effect<void>;
  readonly detail: (id: string, patch: DetailPatch) => Effect.Effect<void>;
  readonly finished: (id: string) => Effect.Effect<void>;
  readonly failed: (
    id: string,
    step: Step,
    message: string,
  ) => Effect.Effect<void>;
  readonly clips: Stream.Stream<ReadonlyArray<string>>;
  readonly clipped: (key: string, outcome: ClipOutcome) => Effect.Effect<void>;
}

export type { ClipOutcome, DetailPatch, VideoPatch };
