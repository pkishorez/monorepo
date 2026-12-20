import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { SourceSchema } from '../../../../../../../../server/rpc/contract/index.js';
import {
  ChangedFiles,
  Patch,
  ReviewedFiles,
  SetReviewed,
} from '../../../../../../../replica/index.js';
import { DevtoolsServer } from '../../../../../../../services/devtools-server/contract/index.js';

const PATH = Schema.String.annotate({
  examples: ['devtools/devtools/src/ui/routes.ts'],
});

export const DiffShape = Actor.define('Diff', {
  description:
    'What changed in one file, or in every file of a folder one under another, with a Viewed check on each',
  requires: [
    DevtoolsServer,
    ...Replica.requires(ChangedFiles, ReviewedFiles, Patch, SetReviewed),
  ],
  props: {
    project: Schema.String,
    source: Schema.NullOr(SourceSchema),
    at: Schema.NullOr(SourceSchema),
    kind: Schema.Literals(['file', 'folder']),
    path: Schema.String,
    section: Schema.NullOr(Schema.String),
  },
  data: {
    files: ChangedFiles.data,
    marks: ReviewedFiles.data,
    patch: Patch.data,
  },
  message: {
    SectionToggled: Schema.Struct({ path: PATH }).annotate({
      title: 'Open or close a file',
      description:
        'Shows or hides one file’s changes in a folder’s review; one is open at a time',
    }),
    Marked: Schema.Struct({
      paths: Schema.Array(PATH),
      reviewed: Schema.Boolean,
    }).annotate({
      title: 'Mark viewed',
      description: 'Marks files reviewed, or not, as they are now',
    }),
    ViewedNext: Schema.Struct({}).annotate({
      title: 'Viewed, next',
      description:
        'Marks the open file reviewed and opens the next; in a folder, the next one in it not reviewed, and past its last the next folder',
    }),
    NextAsked: Schema.Struct({}).annotate({
      title: 'Next',
      description:
        'Opens the next changed file; in a folder, the next file in it',
    }),
    PreviousAsked: Schema.Struct({}).annotate({
      title: 'Previous',
      description:
        'Opens the changed file before; in a folder, the file before in it',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Close',
      description: 'Goes back to the tree alone',
    }),
  },
  emits: {
    SectionChosen: { path: Schema.NullOr(Schema.String) },
    Viewed: { path: Schema.String },
    Next: {},
    Previous: {},
    Closed: {},
  },
});
