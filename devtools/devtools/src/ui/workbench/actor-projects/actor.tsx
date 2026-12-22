import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../routes.js';
import { WorkbenchInstances, WorkbenchProjects } from '../replica/index.js';
import {
  FolderPicker,
  FolderPickerView,
} from './children/actor-folder-picker/index.js';
import { ProjectsShape } from './shape.js';
import { Body } from './view/index.js';

export const Projects = ProjectsShape.build({
  init: () => ({ model: { opened: 0 }, state: { _tag: 'Idle' } }),
  data: {
    projects: WorkbenchProjects.read(() => ({})),
    instances: WorkbenchInstances.read(() => ({})),
  },
  children: {
    picker: Actor.child(FolderPicker, {
      each: ({ model }) => (model.opened === 0 ? [] : [`${model.opened}`]),
      emits: {
        Chosen: ({ project }) => ({ _tag: 'ProjectChosen', project }),
      },
    }),
  },
  states: {
    Idle: {
      on: {
        AddAsked: (_, { model }) => ({
          model: { opened: model.opened + 1 },
          state: { _tag: 'Choosing' },
        }),
      },
    },
    Choosing: {
      on: {
        Dismissed: () => ({ state: { _tag: 'Idle' } }),
        ProjectChosen: ({ project }) => ({
          state: { _tag: 'Idle' },
          command: Router.push(routes.Workbench({ project })),
        }),
      },
    },
  },
});

export const ProjectsView = View.make(Projects, (self) => (
  <Body
    {...self}
    picker={self.children.picker.map((one) => (
      <FolderPickerView key={one.key} instance={one} />
    ))}
  />
));
