import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const Kind = Schema.Literals(['video', 'bookmark']);
export type Kind = typeof Kind.Type;

export const ItemState = Schema.Literals([
  'queued',
  'downloading',
  'ready',
  'failed',
]);
export type ItemState = typeof ItemState.Type;

export const Choice = Schema.Literals(['fillers', 'light', 'normal', 'heavy']);
export type Choice = typeof Choice.Type;

export const Want = Schema.Literals(['ready', 'summary', 'download']);
export type Want = typeof Want.Type;

export const EditState = Schema.Literals([
  'queued',
  'working',
  'ready',
  'failed',
]);
export type EditState = typeof EditState.Type;

export const EditStep = Schema.Literals([
  'waiting',
  'model',
  'listening',
  'judging',
  'cutting',
  'summing',
]);
export type EditStep = typeof EditStep.Type;

export const Edit = Schema.Struct({
  choice: Choice,
  state: EditState,
  step: EditStep,
  progress: Schema.Finite,
  error: Schema.NullOr(Schema.String),
  missing: Schema.NullOr(Schema.String),
  file: Schema.NullOr(Schema.String),
  size: Schema.NullOr(Schema.Finite),
  length: Schema.NullOr(Schema.Finite),
  cuts: Schema.NullOr(Schema.Finite),
  askedAt: Schema.Finite,
});
export type Edit = typeof Edit.Type;

export const ItemRecord = EntityESchema.make('Item', 'id', {
  list: Schema.String,
  kind: Kind,
  url: Schema.String,
  title: Schema.String,
  source: Schema.String,
  about: Schema.String,
  picture: Schema.NullOr(Schema.String),
  next: Schema.Boolean,
  folder: Schema.NullOr(Schema.String),
  placedAt: Schema.Finite,
  watched: Schema.Finite,
  savedAt: Schema.Finite,
  readyAt: Schema.NullOr(Schema.Finite),
  state: ItemState,
  progress: Schema.Finite,
  error: Schema.NullOr(Schema.String),
  duration: Schema.NullOr(Schema.Finite),
  language: Schema.NullOr(Schema.String),
  file: Schema.NullOr(Schema.String),
  size: Schema.NullOr(Schema.Finite),
  edit: Schema.NullOr(Edit),
})
  .evolve('v2', { want: Want, framed: Schema.Boolean }, (v1) => ({
    ...v1,
    framed: false,
    want:
      v1.kind === 'video' && v1.edit === null
        ? ('download' as const)
        : ('ready' as const),
  }))
  .build();

const table = StdTable.define('library').primary('pk', 'sk').build();

const items = table
  .entity(ItemRecord)
  .primary({ pk: ['list'] })
  .build();

export const libraryTable = StdTable.make(table, { items });
