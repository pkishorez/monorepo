import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddProject,
  Folders,
  WorkbenchProjects,
} from '../../../replica/index.js';
import { WorkbenchServer } from '../../../services/workbench-server/contract/index.js';

const CHOSEN = Schema.String.annotate({ examples: ['/Users/ada/code/blog'] });

export const FolderPickerShape = Actor.define('FolderPicker', {
  description:
    'The folders of this computer, from the home folder down, those with a workbench.ts first, to add one as a project',
  requires: [
    WorkbenchServer,
    ...Replica.requires(Folders, WorkbenchProjects, AddProject),
  ],
  data: { folders: Folders.data, projects: WorkbenchProjects.data },
  model: { path: Schema.NullOr(Schema.String) },
  state: {
    Choosing: { refused: Schema.NullOr(Schema.String) },
    Adding: { folder: Schema.String },
  },
  message: {
    FolderEntered: Schema.Struct({
      path: Schema.String.annotate({ examples: ['/Users/ada/code'] }),
    }).annotate({
      title: 'Go to a folder',
      description: 'Shows the folders in a folder, by its whole path',
    }),
    ProjectPicked: Schema.Struct({ folder: CHOSEN }).annotate({
      title: 'Add a project',
      description:
        'Adds the git repository in a folder, by its whole path, and opens it; one already added is only opened',
    }),
    Added: { project: Schema.String.annotate({ examples: ['blog'] }) },
    Refused: {
      message: Schema.String.annotate({
        examples: ['/Users/ada is not a git repository.'],
      }),
    },
  },
  emits: { Chosen: { project: Schema.String } },
});
