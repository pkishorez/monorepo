import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../routes.js';
import {
  AddProject,
  WorkbenchInstances,
  WorkbenchProjects,
  rowsIn,
} from '../replica/index.js';
import { folderName } from './shared/index.js';
import { ProjectsShape } from './shape.js';
import { Body } from './view/index.js';

export const Projects = ProjectsShape.build({
  on: {
    ProjectAdded: ({ folder }, { data }) => {
      const id = folderName(folder);
      const isListed = rowsIn(data.projects.value).some(
        (project) => project.id === id,
      );
      const open = Router.push(routes.Workbench({ project: id }));
      return { command: isListed ? open : [AddProject.run({ id }), open] };
    },
  },
  data: {
    projects: WorkbenchProjects.read(() => ({})),
    instances: WorkbenchInstances.read(() => ({})),
  },
});

export const ProjectsView = View.make(Projects, (self) => <Body {...self} />);
