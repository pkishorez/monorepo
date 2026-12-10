import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type { DeckEntry } from '../../../logic/shared/index.ts';

export class DecksUnreachable extends Schema.TaggedError<DecksUnreachable>()(
  'DecksUnreachable',
  { reason: Schema.String },
) {}

export class Decks extends Context.Service<Decks, DecksService>()(
  'Slides/service/Decks',
) {}

export interface DecksService {
  readonly folder: string;
  readonly watch: Stream.Stream<ReadonlyArray<DeckEntry>, DecksUnreachable>;
  readonly reveal: (path: string) => Effect.Effect<void>;
  readonly copyPath: (path: string) => Effect.Effect<void>;
}

export type { DeckEntry };
