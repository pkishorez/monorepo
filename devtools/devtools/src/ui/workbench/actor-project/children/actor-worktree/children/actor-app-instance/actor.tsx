import { View } from '@kestack/kabuki/react';
import {
  ChangeInstances,
  WorkbenchApps,
  WorkbenchInstances,
  WorkbenchProjects,
} from '../../../../../replica/index.js';
import {
  appStarted,
  instanceDeleted,
  instanceStarted,
  instanceStopped,
  placeIn,
} from '../../shared/index.js';
import { changeThenLeave } from './effects.js';
import { AppInstanceShape } from './shape.js';
import { shownInstance } from './shared/index.js';
import { Body } from './view/index.js';

export const AppInstance = AppInstanceShape.build({
  on: {
    Started: (_, self) => ({
      command: ChangeInstances.run(
        instanceStarted(placeIn(self), self.props.instance),
      ),
    }),
    Stopped: (_, self) => ({
      command: ChangeInstances.run(
        instanceStopped(placeIn(self), self.props.instance),
      ),
    }),
    Deleted: (_, self) => ({
      command: changeThenLeave({
        change: instanceDeleted(placeIn(self), self.props.instance),
        project: self.props.project,
        worktree: self.props.worktree,
        instance: null,
      }),
    }),
    WaySwitched: ({ way }, self) => {
      const shown = shownInstance(self);
      if (shown === null) return {};
      const { app } = shown.instance;
      return {
        command: changeThenLeave({
          change: appStarted(placeIn(self), app, way),
          project: self.props.project,
          worktree: self.props.worktree,
          instance: `${app.replace('/', '-')}-${way}`,
        }),
      };
    },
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

export const AppInstanceView = View.make(AppInstance, (self) => (
  <Body {...self} />
));
