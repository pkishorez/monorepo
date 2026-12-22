import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../../../routes.js';
import {
  ChangeInstances,
  WorkbenchApps,
  WorkbenchInstances,
  WorkbenchProjects,
} from '../../../replica/index.js';
import type { InstancesChange } from '../../../replica/index.js';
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

const changed = (change: InstancesChange) => ({
  model: { refused: null },
  command: ChangeInstances.run(change, {
    failed: ({ message }) => ({ _tag: 'Refused' as const, message }),
  }),
});

export const Worktree = WorktreeShape.build({
  init: () => ({ model: { refused: null } }),
  on: {
    CheckedAgain: (_, { props }) => ({
      command: WorkbenchApps.refresh({
        project: props.project,
        worktree: props.worktree,
      }),
    }),
    Refused: ({ message }) => ({ model: { refused: message } }),
    AppStarted: ({ app, way }, self) =>
      changed(appStarted(placeIn(self), app, way)),
    InstanceStarted: ({ name }, self) =>
      changed(instanceStarted(placeIn(self), name)),
    InstanceStopped: ({ name }, self) =>
      changed(instanceStopped(placeIn(self), name)),
    InstanceDeleted: ({ name }, self) =>
      changed(instanceDeleted(placeIn(self), name)),
    AllStarted: (_, self) => changed(allStarted(placeIn(self))),
    AllStopped: (_, self) => changed(allStopped(placeIn(self))),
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
    apps: WorkbenchApps.read(({ props }) => ({
      project: props.project,
      worktree: props.worktree,
    })),
    instances: WorkbenchInstances.read(() => ({})),
  },
});

export const WorktreeView = View.make(Worktree, (self) => <Body {...self} />);
