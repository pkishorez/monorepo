import { Context, Data, type Effect } from 'effect';
import type {
  Cuts,
  Item,
  Notes,
  Summary,
  Text,
  Transcript,
  Version,
} from '../../../../actions.ts';
import type { Choice, Edit, Kind, Want } from '../../../../tables.ts';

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
    readonly drafted: (draft: Draft) => Row;
    readonly shown: (row: Row) => Item;
    readonly transcript: (
      row: Row,
      version: Version | undefined,
    ) => Effect.Effect<Transcript>;
    readonly summary: (row: Row) => Effect.Effect<Summary>;
    readonly cuts: (row: Row) => Effect.Effect<Cuts>;
    readonly text: (row: Row) => Effect.Effect<Text>;
    readonly sharedUrl: (id: string) => string;
  }
>()('Library/server/Shelf') {}

export type Row = Omit<Item, 'fileUrl' | 'trimmedUrl' | 'pictureUrl'>;

export type Change = Partial<Omit<Row, 'id'>>;

export interface Draft {
  readonly id: string;
  readonly link: string;
  readonly kind: Kind;
  readonly want: Want;
  readonly next: boolean;
  readonly folder: string | null;
  readonly choice: Choice;
  readonly now: number;
}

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
