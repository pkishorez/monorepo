import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { SourceSchema } from '../../../../../../server/rpc/contract/index.js';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChangedFiles,
  Patch,
  ReviewedFiles,
  SetReviewed,
} from '../../../../../replica/index.js';
import { DevtoolsServer } from '../../../../../services/devtools-server/contract/index.js';

export const ShownSchema = Schema.Literals(['all', 'changes']);

const PATH = Schema.String.annotate({
  examples: ['devtools/devtools/src/ui/routes.ts'],
});

export const ReviewShape = Actor.define('Review', {
  description:
    'One review: the files a pull request, a worktree or a comparison changes, as a tree of folders with a Reviewed check on each, and a file’s diff beside it',
  requires: [
    Navigation,
    DevtoolsServer,
    ...Replica.requires(ChangedFiles, ReviewedFiles, Patch, SetReviewed),
  ],
  props: {
    project: Schema.String,
    source: Schema.NullOr(SourceSchema),
  },
  data: {
    files: ChangedFiles.data,
    marks: ReviewedFiles.data,
    patch: Patch.data,
  },
  model: {
    opened: Schema.NullOr(Schema.String),
    closed: Schema.Array(Schema.String),
    shown: ShownSchema,
  },
  message: {
    FolderToggled: Schema.Struct({ path: PATH }).annotate({
      title: 'Open or close a folder',
      description: 'Shows or hides what a folder of the tree holds',
    }),
    FileOpened: Schema.Struct({ path: PATH }).annotate({
      title: 'Open a diff',
      description: 'Shows what changed in one file, beside the tree',
    }),
    DiffClosed: Schema.Struct({}).annotate({
      title: 'Close the diff',
      description: 'Goes back to the tree alone',
    }),
    Marked: Schema.Struct({
      paths: Schema.Array(PATH),
      reviewed: Schema.Boolean,
    }).annotate({
      title: 'Mark reviewed',
      description:
        'Marks files reviewed, or not, as they are now: a file, or every changed file in a folder',
    }),
    ReviewedNext: Schema.Struct({}).annotate({
      title: 'Reviewed, next',
      description:
        'Marks the open file reviewed and opens the next one not reviewed yet',
    }),
    PreviousAsked: Schema.Struct({}).annotate({
      title: 'Previous file',
      description: 'Opens the changed file before the open one',
    }),
    ShownChosen: Schema.Struct({ shown: ShownSchema }).annotate({
      title: 'Show unchanged files',
      description:
        'Shows the unchanged files beside the changed ones, dimmed, or the changes only',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Close the review',
      description: 'Goes back to the Project',
    }),
  },
});
