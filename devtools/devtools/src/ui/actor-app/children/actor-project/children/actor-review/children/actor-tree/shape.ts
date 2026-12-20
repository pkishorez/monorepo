import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { SourceSchema } from '../../../../../../../../server/rpc/contract/index.js';
import {
  ChangedFiles,
  OpenFolders,
  ReviewFolders,
  ReviewedFiles,
  SetReviewed,
} from '../../../../../../../replica/index.js';
import { DevtoolsServer } from '../../../../../../../services/devtools-server/contract/index.js';

const PATH = Schema.String.annotate({
  examples: ['devtools/devtools/src/ui', 'devtools/devtools/src/ui/routes.ts'],
});

export const TreeShape = Actor.define('Tree', {
  description:
    'The files a review changes as a tree of folders, the unchanged ones dimmed, each with its Reviewed check',
  requires: [
    DevtoolsServer,
    ...Replica.requires(
      ChangedFiles,
      ReviewedFiles,
      OpenFolders,
      ReviewFolders,
      SetReviewed,
    ),
  ],
  props: {
    project: Schema.String,
    source: Schema.NullOr(SourceSchema),
    opened: Schema.NullOr(Schema.String),
  },
  data: {
    files: ChangedFiles.data,
    marks: ReviewedFiles.data,
    folders: OpenFolders.data,
  },
  model: {
    filter: Schema.String,
    hideReviewed: Schema.Boolean,
    selected: Schema.NullOr(Schema.String),
  },
  message: {
    FolderToggled: Schema.Struct({ path: PATH, open: Schema.Boolean }).annotate(
      {
        title: 'Open or close a folder',
        description:
          'Shows or hides what a folder holds, and keeps it so while DevTools runs',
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
      description: 'Hides the files reviewed, and folders with all reviewed',
    }),
  },
  emits: {
    FileChosen: { path: Schema.String },
    ReviewChosen: { path: Schema.String },
  },
});
