import { Context, Data, type Effect } from 'effect';
import type { Item, Notes } from '../../../../../actions.ts';
import type { Choice, Edit, Want } from '../../../../../tables.ts';

export class ShelfFailed extends Data.TaggedError('ShelfFailed')<{
  readonly why: string;
}> {}

export class Shelf extends Context.Service<
  Shelf,
  {
    readonly load: Effect.Effect<ReadonlyArray<Row>>;
    readonly keep: (
      row: Row,
      write: 'insert' | 'update',
    ) => Effect.Effect<void, ShelfFailed>;
    readonly forget: (id: string) => Effect.Effect<void, ShelfFailed>;
    readonly share: (
      id: string,
      notes: Notes,
    ) => Effect.Effect<void, ShelfFailed>;
    readonly missing: Effect.Effect<ReadonlyArray<string>>;
    readonly install: (missing: ReadonlyArray<string>) => string;
    readonly said: (
      line: string,
      kind?: 'success' | 'warning',
    ) => Effect.Effect<void>;
    readonly fetch: (row: Row, told: Fetching) => Effect.Effect<void>;
    readonly read: (row: Row, told: Reading) => Effect.Effect<void>;
    readonly trim: (row: Row, told: Trimming) => Effect.Effect<void>;
    readonly arrange: (row: Row, asked: Asked) => Effect.Effect<Row>;
  }
>()('Library/server/Shelf') {}

export type Row = Omit<Item, 'fileUrl' | 'trimmedUrl'>;

export type Change = Partial<Omit<Row, 'id'>>;

export type Asked =
  | { readonly _tag: 'Retry' }
  | { readonly _tag: 'Want'; readonly want: Want }
  | { readonly _tag: 'Trim'; readonly choice: Choice }
  | { readonly _tag: 'Cancel' };

export interface Fetching {
  readonly started: Effect.Effect<void>;
  readonly described: (change: Change) => Effect.Effect<void>;
  readonly progressed: (fraction: number) => Effect.Effect<void>;
  readonly downloaded: (done: {
    readonly file: string;
    readonly size: number;
    readonly readyAt: number;
  }) => Effect.Effect<void>;
  readonly failed: (why: string) => Effect.Effect<void>;
}

export interface Reading {
  readonly known: (change: Change) => Effect.Effect<void>;
  readonly ended: (change: Change) => Effect.Effect<void>;
}

export interface Trimming {
  readonly stepped: (change: Partial<Edit>) => Effect.Effect<void>;
  readonly ended: (change: Change) => Effect.Effect<void>;
}
