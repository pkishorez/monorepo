import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

import {
  FolderSchema,
  ProjectEntrySchema,
} from '../../../../../../../server/rpc/projects/contract/index.js';
import { Projects } from '../../../../../../../services/projects/contract/index.js';

const ListingSchema = Schema.Struct({
  query: Schema.String,
  hidden: Schema.Boolean,
  path: Schema.String,
  kind: Schema.NullOr(Schema.Literals(['monorepo', 'package'])),
  folders: Schema.Array(FolderSchema),
  truncated: Schema.Boolean,
  problem: Schema.NullOr(Schema.String),
});
export type Listing = typeof ListingSchema.Type;

const ModelSchema = Schema.Struct({
  home: Schema.NullOr(Schema.String),
  segments: Schema.Array(Schema.String),
  query: Schema.String,
  listing: Schema.NullOr(ListingSchema),
  adding: Schema.NullOr(Schema.String),
  problem: Schema.NullOr(Schema.String),
});
export type Model = typeof ModelSchema.Type;

export const FolderPickerShape = Actor.define('FolderPicker', {
  requires: [Projects],
  model: ModelSchema,
  message: {
    Typed: Schema.Struct({ query: Schema.String }).annotate({
      description:
        'Search the folder shown, or go to a folder by its path when the text holds a /',
    }),
    Entered: Schema.Struct({ name: Schema.String }).annotate({
      description: 'Go into one folder of the folder shown',
    }),
    WentUp: Schema.Struct({}).annotate({
      description: 'Go back to the folder around the one shown',
    }),
    Chose: Schema.Struct({}).annotate({
      description: 'Open the folder shown as a project',
    }),
    Dismissed: Schema.Struct({}).annotate({
      description: 'Close without opening a folder',
    }),
    Loaded: {
      segments: Schema.Array(Schema.String),
      home: Schema.NullOr(Schema.String),
      listing: ListingSchema,
    },
    Added: { project: ProjectEntrySchema },
    AddRefused: { problem: Schema.String },
  },
  emits: {
    Added: { project: ProjectEntrySchema },
    Dismissed: {},
  },
});
