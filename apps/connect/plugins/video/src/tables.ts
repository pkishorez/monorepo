import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const VideoState = Schema.Literals([
  'queued',
  'downloading',
  'ready',
  'failed',
]);
export type VideoState = typeof VideoState.Type;

export const Choice = Schema.Literals(['fillers', 'light', 'normal', 'heavy']);
export type Choice = typeof Choice.Type;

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

export const VideoRecord = EntityESchema.make('Video', 'id', {
  list: Schema.String,
  url: Schema.String,
  title: Schema.NullOr(Schema.String),
  channel: Schema.NullOr(Schema.String),
  duration: Schema.NullOr(Schema.Finite),
  thumbnail: Schema.NullOr(Schema.String),
  state: VideoState,
  progress: Schema.Finite,
  error: Schema.NullOr(Schema.String),
  file: Schema.NullOr(Schema.String),
  size: Schema.NullOr(Schema.Finite),
  savedAt: Schema.Finite,
  readyAt: Schema.NullOr(Schema.Finite),
})
  .evolve(
    'v2',
    { edit: Schema.NullOr(Edit), language: Schema.NullOr(Schema.String) },
    (v1) => ({ ...v1, edit: null, language: null }),
  )
  .build();

const table = StdTable.define('videos').primary('pk', 'sk').build();

const videos = table
  .entity(VideoRecord)
  .primary({ pk: ['list'] })
  .build();

export const videosTable = StdTable.make(table, { videos });
