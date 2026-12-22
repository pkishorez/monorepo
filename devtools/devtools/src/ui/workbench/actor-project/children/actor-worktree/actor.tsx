import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../../../routes.js';
import {
  ChangeInstances,
  WorkbenchInstances,
  WorkbenchProjects,
} from '../../../replica/index.js';
import { WorktreeShape } from './shape.js';
import {
  allStarted,
  allStopped,
  appStarted,
  instanceDeleted,
  instanceStarted,
  instanceStopped,
  placeIn,
} from './shared/index.js';
import { Body } from './view/index.js';

export const Worktree = WorktreeShape.build({
  on: {
    AppStarted: ({ app, way }, self) => ({
      command: ChangeInstances.run(appStarted(placeIn(self), app, way)),
    }),
    InstanceStarted: ({ name }, self) => ({
      command: ChangeInstances.run(instanceStarted(placeIn(self), name)),
    }),
    InstanceStopped: ({ name }, self) => ({
      command: ChangeInstances.run(instanceStopped(placeIn(self), name)),
    }),
    InstanceDeleted: ({ name }, self) => ({
      command: ChangeInstances.run(instanceDeleted(placeIn(self), name)),
    }),
    AllStarted: (_, self) => ({
      command: ChangeInstances.run(allStarted(placeIn(self))),
    }),
    AllStopped: (_, self) => ({
      command: ChangeInstances.run(allStopped(placeIn(self))),
    }),
    InstanceClosed: (_, { props }) => ({
      command: Router.replace(
        routes.Workbench.Worktree({
          project: props.project,
          worktree: props.worktree,
        }),
      ),
    }),
  },
  data: {
    projects: WorkbenchProjects.read(() => ({})),
    instances: WorkbenchInstances.read(() => ({})),
  },
});

export const WorktreeView = View.make(Worktree, (self) => <Body {...self} />);
