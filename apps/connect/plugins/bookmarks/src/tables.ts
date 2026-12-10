import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const BookmarkRecord = EntityESchema.make('Bookmark', 'id', {
  list: Schema.String,
  url: Schema.String,
  title: Schema.String,
  description: Schema.String,
  icon: Schema.NullOr(Schema.String),
  image: Schema.NullOr(Schema.String),
  site: Schema.String,
  tags: Schema.Array(Schema.String),
  read: Schema.Boolean,
  video: Schema.Boolean,
  savedAt: Schema.Finite,
  metaFetchedAt: Schema.NullOr(Schema.Finite),
}).build();

const table = StdTable.define('bookmarks').primary('pk', 'sk').build();

const bookmarks = table
  .entity(BookmarkRecord)
  .primary({ pk: ['list'] })
  .build();

export const bookmarksTable = StdTable.make(table, { bookmarks });
