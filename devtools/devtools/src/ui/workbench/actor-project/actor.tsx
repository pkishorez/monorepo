import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../routes.js';
import {
  WorkbenchInstances,
  WorkbenchProjects,
  rowsIn,
} from '../replica/index.js';
import { removeThenLeave } from './effects.js';
import { isUp } from './shared/index.js';
import { ProjectShape } from './shape.js';
import { Body } from './view/index.js';

export const Project = ProjectShape.build({
  on: {
    Removed: (_, { props, data }) => ({
      command: removeThenLeave({
        id: props.project,
        stopped: rowsIn(data.instances.value)
          .filter(
            (instance) => instance.project === props.project && isUp(instance),
          )
          .map((instance) => ({ ...instance, status: 'Stopped' as const })),
      }),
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
