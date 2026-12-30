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
import { placeIn, startAsked, stopAsked } from './shared/index.js';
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
    Refused: ({ message }) => ({ model: { refused: message } }),
    Started: ({ what }, self) => ({
      model: { refused: null },
      command: StartInstances.run(startAsked(placeIn(self), what), { failed }),
    }),
    Rebuilt: ({ what }, self) => ({
      model: { refused: null },
      command: StartInstances.run(
        startAsked(placeIn(self), what, { rebuild: true }),
        { failed },
      ),
    }),
    TestsPlayed: ({ group }, { props }) => ({
      model: { refused: null },
      command: PlayScenarios.run(
        {
          project: props.project,
          worktree: props.worktree,
          scenarios: [group],
          rebuild: false,
        },
        { failed },
      ),
    }),
    TestsStopped: () => ({
      model: { refused: null },
      command: StopScenarios.run({}, { failed }),
    }),
    Stopped: ({ what }, self) => ({
      model: { refused: null },
      command: StopInstances.run(stopAsked(placeIn(self), what), { failed }),
    }),
    Deleted: ({ instance }, { props }) => ({
      model: { refused: null },
      command: DeleteInstance.run(
        {
          project: props.project,
          worktree: props.worktree,
          name: instance,
        },
        { failed },
      ),
    }),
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
    BrowserStopped: ({ id }) => ({
      model: { refused: null },
      command: CloseBrowser.run({ id }, { failed }),
    }),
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
