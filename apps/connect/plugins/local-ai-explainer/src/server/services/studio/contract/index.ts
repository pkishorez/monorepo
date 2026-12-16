import { Context, Data, type Effect } from 'effect';
import type { CatalogItem, Entry, Series } from '../../../../actions.ts';

export class StudioFailed extends Data.TaggedError('StudioFailed')<{
  readonly why: string;
}> {}

export class Studio extends Context.Service<
  Studio,
  {
    readonly load: Effect.Effect<ReadonlyArray<CatalogItem>>;
    readonly save: (
      row: CatalogItem,
      write: Write,
    ) => Effect.Effect<void, StudioFailed>;
    readonly setup: Effect.Effect<void, StudioFailed>;
    readonly produce: (
      job: CatalogItem,
      told: Told,
    ) => Effect.Effect<void, StudioFailed>;
    readonly said: (
      line: string,
      kind: 'success' | 'warning',
    ) => Effect.Effect<void>;
  }
>()('Director/server/Studio') {}

export type Write = 'insert' | 'update' | 'none';

export interface Told {
  readonly planned: (
    sources: ReadonlyArray<string>,
    lessons: Series['lessons'],
  ) => Effect.Effect<void>;
  readonly progress: (line: string) => Effect.Effect<void>;
  readonly lesson: (lesson: number, of: number) => Effect.Effect<void>;
  readonly rendered: (lesson: number, url: string) => Effect.Effect<void>;
  readonly logged: (entry: Entry) => Effect.Effect<void>;
}
