import { Context, type Effect, type Stream } from 'effect';
import type { Card, CardNotFound, Column } from '../../../../plugin.ts';

export class Board extends Context.Service<Board, BoardService>()(
  'Board/server/Board',
) {}

export interface BoardService {
  readonly list: Effect.Effect<ReadonlyArray<Card>>;
  readonly watch: Stream.Stream<ReadonlyArray<Card>>;
  readonly add: (title: string, column: Column) => Effect.Effect<Card>;
  readonly move: (
    id: string,
    column: Column,
    before: string | null,
  ) => Effect.Effect<Card, CardNotFound>;
  readonly rename: (
    id: string,
    title: string,
  ) => Effect.Effect<Card, CardNotFound>;
  readonly remove: (id: string) => Effect.Effect<void, CardNotFound>;
}
