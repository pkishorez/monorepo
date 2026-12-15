import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

import { ProjectEntrySchema } from '../../../../../server/rpc/projects/contract/index.js';
import { Projects } from '../../../../../services/projects/contract/index.js';

const RemovedSchema = Schema.Struct({
  project: ProjectEntrySchema,
  problem: Schema.NullOr(Schema.String),
});

export const ProjectListShape = Actor.define('ProjectList', {
  requires: [Projects],
  props: {
    projects: Schema.NullOr(Schema.Array(ProjectEntrySchema)),
    problem: Schema.NullOr(Schema.String),
  },
  model: {
    removed: Schema.Array(RemovedSchema),
    adding: Schema.Boolean,
  },
  message: {
    Picked: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Open one saved project',
    }),
    Removed: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Take one project off the list; its folder on disk is left alone',
    }),
    RemoveRefused: { id: Schema.String, problem: Schema.String },
    Undone: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Put a project just taken off back on the list',
    }),
    Restored: {},
    Retried: Schema.Struct({}).annotate({
      description: 'Read the list of projects again',
    }),
    FolderAsked: Schema.Struct({}).annotate({
      description: 'Look for a folder to open as a project',
    }),
    FolderLeft: {},
    FolderAdded: { project: ProjectEntrySchema },
    Forgotten: {},
  },
  emits: {
    Picked: { project: ProjectEntrySchema },
    Changed: {},
  },
});
