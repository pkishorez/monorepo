import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { SourceSchema } from '../../../../../../../../server/rpc/contract/index.js';
import {
  ChangedFiles,
  ChosenPreferences,
  OpenFolders,
  Preferences,
  ReviewFolders,
  ReviewedFiles,
  SetReviewed,
  preference,
} from '../../../../../../../replica/index.js';
import { DevtoolsServer } from '../../../../../../../services/devtools-server/contract/index.js';

const UnchangedSchema = Schema.Literals(['show', 'dim', 'hide']);

export const ReviewOptions = preference(
  'review-options',
  Schema.Struct({ hideReviewed: Schema.Boolean, unchanged: UnchangedSchema }),
  { hideReviewed: false, unchanged: 'hide' },
);

const PATH = Schema.String.annotate({
  examples: ['devtools/devtools/src/ui', 'devtools/devtools/src/ui/routes.ts'],
});

export const TreeShape = Actor.define('Tree', {
  description:
    'The files a review changes as a tree of folders, each with its Reviewed check; the files it does not change hidden, dimmed or shown as I chose',
  requires: [
    DevtoolsServer,
    ...Replica.requires(
      ChangedFiles,
      ReviewedFiles,
      OpenFolders,
      ReviewFolders,
      SetReviewed,
      ChosenPreferences,
      Preferences,
    ),
  ],
  props: {
    project: Schema.String,
    source: Schema.NullOr(SourceSchema),
    opened: Schema.NullOr(Schema.String),
    active: Schema.NullOr(Schema.String),
  },
  data: {
    files: ChangedFiles.data,
    marks: ReviewedFiles.data,
    folders: OpenFolders.data,
    options: ChosenPreferences.data,
  },
  model: {
    filter: Schema.String,
    selected: Schema.NullOr(Schema.String),
  },
  message: {
    FolderToggled: Schema.Struct({ path: PATH, open: Schema.Boolean }).annotate(
      {
        title: 'Open or close a folder',
        description:
          'Shows or hides what a folder holds, and keeps it so on this device',
      },
    ),
    FileChosen: Schema.Struct({ path: PATH }).annotate({
      title: 'Open a file',
      description: 'Opens what changed in one file beside the tree',
    }),
    ReviewChosen: Schema.Struct({ path: PATH }).annotate({
      title: 'Review a folder',
      description: 'Opens the files a folder changes, one under another',
    }),
    FileHovered: Schema.Struct({ path: PATH }).annotate({
      title: 'Point at a file',
      description:
        'Rests the pointer on a file, to read its diff before it opens',
    }),
    FolderOpenedByLevel: Schema.Struct({ path: PATH }).annotate({
      title: 'Open a folder a level at a time',
      description:
        'Opens a folder with only its first level showing; when it shows just that, opens every folder inside it instead',
    }),
    Marked: Schema.Struct({ path: PATH, reviewed: Schema.Boolean }).annotate({
      title: 'Mark reviewed',
      description:
        'Marks a file reviewed, or not, as it is now; for a folder, every changed file under it',
    }),
    FilterChanged: Schema.Struct({
      filter: Schema.String.annotate({ examples: ['shape', ''] }),
    }).annotate({
      title: 'Filter files',
      description:
        'Shows only the files whose path holds this text, in any case, with their folders open',
    }),
    HideReviewedChosen: Schema.Struct({ hidden: Schema.Boolean }).annotate({
      title: 'Hide reviewed',
      description:
        'Hides the files reviewed, and folders with all reviewed, in every review, kept on this device',
    }),
    UnchangedChosen: Schema.Struct({ unchanged: UnchangedSchema }).annotate({
      title: 'Show unchanged files',
      description:
        'Shows the files and folders a review does not change as they are, dimmed, or not at all, in every review, kept on this device',
    }),
  },
  emits: {
    FileChosen: { path: Schema.String },
    ReviewChosen: { path: Schema.String },
    FileHovered: { path: Schema.String },
    Viewed: { path: Schema.String },
  },
});
