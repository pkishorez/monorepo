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
}).build();

const table = StdTable.define('videos').primary('pk', 'sk').build();

const videos = table
  .entity(VideoRecord)
  .primary({ pk: ['list'] })
  .build();

export const videosTable = StdTable.make(table, { videos });
