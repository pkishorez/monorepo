import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../routes.js';
import { WorkbenchInstances, WorkbenchProjects } from '../replica/index.js';
import { removeThenLeave } from './effects.js';
import { ProjectShape } from './shape.js';
import { Body } from './view/index.js';

export const Project = ProjectShape.build({
  init: () => ({ model: { refused: null } }),
  on: {
    Refused: ({ message }) => ({ model: { refused: message } }),
    RefusalSeen: () => ({ model: { refused: null } }),
    Removed: (_, { props }) => ({
      command: removeThenLeave({ id: props.project }),
    }),
    WorktreeClosed: (_, { props }) => ({
      command: Router.replace(routes.Workbench({ project: props.project })),
    }),
  },
  data: {
    projects: WorkbenchProjects.read(() => ({})),
    instances: WorkbenchInstances.read(() => ({})),
  },
});

export const ProjectView = View.make(Project, (self) => <Body {...self} />);
