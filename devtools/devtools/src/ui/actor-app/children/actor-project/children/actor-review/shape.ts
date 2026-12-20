import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { SourceSchema } from '../../../../../../server/rpc/contract/index.js';
import { Replica } from '@kestack/replica-toolkit';
import { ChangedFiles } from '../../../../../replica/index.js';

export const OpenedSchema = Schema.Struct({
  kind: Schema.Literals(['file', 'folder']),
  path: Schema.String,
});

const PATH = Schema.String.annotate({
  examples: ['devtools/devtools/src/ui/routes.ts'],
});

export const ReviewShape = Actor.define('Review', {
  description:
    'One review: the files a pull request, a worktree or a comparison changes, as a tree, and the diff of a file or of a folder’s files beside it',
  requires: [Navigation, ...Replica.requires(ChangedFiles)],
  props: {
    project: Schema.String,
    source: Schema.NullOr(SourceSchema),
  },
  data: { files: ChangedFiles.data },
  model: { opened: Schema.NullOr(OpenedSchema) },
  message: {
    FileOpened: Schema.Struct({ path: PATH }).annotate({
      title: 'Open a diff',
      description: 'Shows what changed in one file, beside the tree',
    }),
    ReviewOpened: Schema.Struct({ path: PATH }).annotate({
      title: 'Review a folder',
      description:
        'Shows the files a folder changes one under another, the first not reviewed open',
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
    Closed: Schema.Struct({}).annotate({
      title: 'Close the review',
      description: 'Goes back to the Project',
    }),
  },
});
