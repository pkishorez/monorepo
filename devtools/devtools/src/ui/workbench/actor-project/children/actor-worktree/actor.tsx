import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../../../routes.js';
import {
  CloseBrowser,
  DeleteInstance,
  OpenBrowser,
  PlayScenarios,
  StartInstances,
  StopInstances,
  StopScenarios,
  WorkbenchApps,
  WorkbenchBrowsers,
  WorkbenchInstances,
  WorkbenchProjects,
  WorkbenchScenarioRuns,
  WorkbenchScenarios,
} from '../../../replica/index.js';
import { KabukiSessions } from '../../../../replica/index.js';
import { WorktreeShape } from './shape.js';
import {
  changeRefused,
  closeRefused,
  placeIn,
  refusedWith,
  startAsked,
  startRefused,
  stopAsked,
  unlessRefused,
} from './shared/index.js';
import { Body } from './view/index.js';

const failed = ({ message }: { readonly message: string }) => ({
  _tag: 'Refused' as const,
  message,
});

export const Worktree = WorktreeShape.build({
  init: () => ({ model: { refused: null } }),
  on: {
    CheckedAgain: (_, { props: { project, worktree } }) => ({
      command: [
        WorkbenchApps.refresh({ project, worktree }),
        WorkbenchScenarios.refresh({ project, worktree }),
      ],
    }),
    Refused: ({ message }) => ({ model: { refused: refusedWith(message) } }),
    RefusalSeen: () => ({ model: { refused: null } }),
    Started: ({ what }, self) =>
      unlessRefused(startRefused(placeIn(self), what), () => ({
        command: StartInstances.run(startAsked(placeIn(self), what), {
          failed,
        }),
      })),
    Rebuilt: ({ what }, self) =>
      unlessRefused(startRefused(placeIn(self), what), () => ({
        command: StartInstances.run(
          startAsked(placeIn(self), what, { rebuild: true }),
          {
            failed,
          },
        ),
      })),
    TestsPlayed: ({ groups }, { props }) => ({
      model: { refused: null },
      command: PlayScenarios.run(
        {
          project: props.project,
          worktree: props.worktree,
          scenarios: groups,
          rebuild: false,
        },
        { failed },
      ),
    }),
    TestsStopped: () => ({
      model: { refused: null },
      command: StopScenarios.run({}, { failed }),
    }),
    Stopped: ({ what }, self) =>
      unlessRefused(changeRefused(placeIn(self), what), () => ({
        command: StopInstances.run(stopAsked(placeIn(self), what), { failed }),
      })),
    Deleted: ({ instance: name }, self) =>
      unlessRefused(
        changeRefused(placeIn(self), { _tag: 'Instance', name }),
        () => ({
          command: DeleteInstance.run(
            {
              project: self.props.project,
              worktree: self.props.worktree,
              name,
            },
            { failed },
          ),
        }),
      ),
    BrowserAdded: ({ instance }, { props }) => ({
      model: { refused: null },
      command: OpenBrowser.run(
        {
          project: props.project,
          worktree: props.worktree,
          name: instance,
          kind: 'Chrome',
        },
        { failed },
      ),
    }),
    BrowserStopped: ({ id }, self) => {
      const { browsers, instances } = placeIn(self);
      const browser = browsers.find((one) => one.id === id);
      return browser === undefined
        ? {}
        : unlessRefused(closeRefused(instances, browser), () => ({
            command: CloseBrowser.run({ id }, { failed }),
          }));
    },
    Returned: (_, { props }) => ({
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
    browsers: WorkbenchBrowsers.read(() => ({})),
    scenarios: WorkbenchScenarios.read(({ props }) => ({
      project: props.project,
      worktree: props.worktree,
    })),
    runs: WorkbenchScenarioRuns.read(() => ({})),
    sessions: KabukiSessions.read(() => ({})),
  },
});

export const WorktreeView = View.make(Worktree, (self) => <Body {...self} />);
