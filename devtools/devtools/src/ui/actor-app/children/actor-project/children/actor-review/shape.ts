import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import {
  SourceSchema,
  VerdictSchema,
} from '../../../../../../server/rpc/contract/index.js';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChangedFiles,
  Contents,
  Patch,
  ReviewFolders,
  ReviewedFiles,
  SetReviewed,
  SubmitReview,
} from '../../../../../replica/index.js';
import { DevtoolsServer } from '../../../../../services/devtools-server/contract/index.js';

const PATH = Schema.String.annotate({
  examples: ['devtools/devtools/src/ui/routes.ts'],
});

export const OpenedSchema = Schema.Union([
  Schema.TaggedStruct('Diff', { path: Schema.String }),
  Schema.TaggedStruct('FolderReview', {
    path: Schema.String,
    section: Schema.NullOr(Schema.String),
  }),
  Schema.TaggedStruct('Contents', { path: Schema.String }),
]);

export type Opened = typeof OpenedSchema.Type;

export const ReviewShape = Actor.define('Review', {
  description:
    'One review: the files a pull request, a worktree or a comparison changes, as a tree, and beside it the diff of a file, the review of a folder, or an unchanged file’s contents',
  requires: [
    Navigation,
    DevtoolsServer,
    ...Replica.requires(
      ChangedFiles,
      ReviewedFiles,
      ReviewFolders,
      Patch,
      Contents,
      SetReviewed,
      SubmitReview,
    ),
  ],
  props: {
    project: Schema.String,
    source: Schema.NullOr(SourceSchema),
  },
  data: {
    files: ChangedFiles.data,
    marks: ReviewedFiles.data,
    sending: SubmitReview.transactions.data,
  },
  model: {
    opened: Schema.NullOr(OpenedSchema),
    verdict: Schema.Struct({
      open: Schema.Boolean,
      chosen: VerdictSchema,
      text: Schema.String,
    }),
  },
  state: {
    Idle: {},
    Reloading: {},
    ReloadFailed: { message: Schema.String },
  },
  message: {
    FileOpened: Schema.Struct({ path: PATH }).annotate({
      title: 'Open a file',
      description:
        'Shows beside the tree what changed in a file, or all of it when it did not change',
    }),
    ReviewOpened: Schema.Struct({ path: PATH }).annotate({
      title: 'Review a folder',
      description:
        'Shows the files a folder changes one under another, the first not reviewed open',
    }),
    Viewed: Schema.Struct({ path: PATH }).annotate({
      title: 'Viewed, next',
      description:
        'Marks the open file reviewed, as it is now, and opens the next changed file; in a folder, the next one in it not reviewed, and past its last the next folder',
    }),
    SectionChosen: Schema.Struct({ path: Schema.NullOr(PATH) }).annotate({
      title: 'Open a file in the folder',
      description:
        'Opens one file of the folder under review, closing the one open, or closes it; the tree shows where it is',
    }),
    FileHovered: Schema.Struct({ path: PATH }).annotate({
      title: 'Point at a file',
      description: 'Starts reading the diff of a changed file before it opens',
    }),
    NextAsked: Schema.Struct({}).annotate({
      title: 'Next',
      description:
        'Opens the changed file after the open one, or the first; with a folder open, the next folder with changes',
    }),
    PreviousAsked: Schema.Struct({}).annotate({
      title: 'Previous',
      description:
        'Opens the changed file before the open one; with a folder open, the folder with changes before it',
    }),
    DiffClosed: Schema.Struct({}).annotate({
      title: 'Close the diff',
      description: 'Goes back to the tree alone',
    }),
    ReloadAsked: Schema.Struct({}).annotate({
      title: 'Reload',
      description:
        'Fetches from origin, then reads the changed files and the open file again, keeping what is shown until they answer',
    }),
    Reloaded: Schema.Struct({}),
    ReloadFailed: Schema.Struct({
      message: Schema.String.annotate({
        examples: ['git could not reach origin.'],
      }),
    }),
    VerdictAsked: Schema.Struct({}).annotate({
      title: 'Review the pull request',
      description:
        'Opens the review of the whole pull request on GitHub: approve it, request changes or comment',
    }),
    VerdictDismissed: Schema.Struct({}).annotate({
      title: 'Close the review dialog',
      description: 'Closes it, keeping what was typed until the review closes',
    }),
    VerdictChosen: Schema.Struct({ verdict: VerdictSchema }).annotate({
      title: 'Choose a verdict',
      description:
        'Approve, request changes or comment; on my own pull request GitHub takes only a comment',
    }),
    VerdictTyped: Schema.Struct({
      text: Schema.String.annotate({ examples: ['', 'Looks good.'] }),
    }).annotate({
      title: 'Write the review',
      description:
        'The text sent with the review: GitHub needs it to request changes or comment, not to approve',
    }),
    VerdictSent: Schema.Struct({}).annotate({
      title: 'Send the review',
      description:
        'Sends the verdict and its text to GitHub as the account that reads the pull request, and waits for GitHub to take it',
    }),
    VerdictTaken: Schema.Struct({}),
    Closed: Schema.Struct({}).annotate({
      title: 'Close the review',
      description: 'Goes back to the Project',
    }),
  },
});
