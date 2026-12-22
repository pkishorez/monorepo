import { View } from '@kestack/kabuki/react';
import {
  AddProject,
  Folders,
  WorkbenchProjects,
} from '../../../replica/index.js';
import { projectIn } from './shared/index.js';
import { FolderPickerShape } from './shape.js';
import { Body } from './view/index.js';

export const FolderPicker = FolderPickerShape.build({
  init: () => ({
    model: { path: null },
    state: { _tag: 'Choosing', refused: null },
  }),
  data: {
    folders: Folders.read(({ model }) => ({ path: model.path })),
    projects: WorkbenchProjects.read(() => ({})),
  },
  states: {
    Choosing: {
      on: {
        FolderEntered: ({ path }) => ({
          model: { path },
          state: { _tag: 'Choosing', refused: null },
        }),
        ProjectPicked: ({ folder }, self) => {
          const project = projectIn(self, folder);
          return project === null
            ? {
                state: { _tag: 'Adding', folder },
                command: AddProject.run(
                  { folder },
                  {
                    done: ({ id }) => ({ _tag: 'Added', project: id }),
                    failed: ({ message }) => ({ _tag: 'Refused', message }),
                  },
                ),
              }
            : { emit: { _tag: 'Chosen', project } };
        },
      },
    },
    Adding: {
      on: {
        Added: ({ project }) => ({
          state: { _tag: 'Choosing', refused: null },
          emit: { _tag: 'Chosen', project },
        }),
        Refused: ({ message }) => ({
          state: { _tag: 'Choosing', refused: message },
        }),
      },
    },
  },
});

export const FolderPickerView = View.make(FolderPicker, (self) => (
  <Body {...self} />
));
