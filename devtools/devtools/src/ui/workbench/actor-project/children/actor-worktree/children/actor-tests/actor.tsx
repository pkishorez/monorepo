import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { routes } from '../../../../../../routes.js';
import {
  PlayScenarios,
  StopScenarios,
  WorkbenchApps,
  WorkbenchBrowsers,
  WorkbenchInstances,
  WorkbenchProjects,
  WorkbenchScenarioRuns,
  WorkbenchScenarios,
} from '../../../../../replica/index.js';
import { KabukiSessions } from '../../../../../../replica/index.js';
import { TestsShape } from './shape.js';
import { Body } from './view/index.js';

const failed = ({ message }: { readonly message: string }) => ({
  _tag: 'Refused' as const,
  message,
});

export const Tests = TestsShape.build({
  init: () => ({ model: { refused: null } }),
  on: {
    Played: ({ scenarios, rebuild, keepOpen }, { props }) => ({
      model: { refused: null },
      command: PlayScenarios.run(
        {
          project: props.project,
          worktree: props.worktree,
          scenarios,
          rebuild,
          keepOpen,
        },
        { failed },
      ),
    }),
    Stopped: () => ({
      model: { refused: null },
      command: StopScenarios.run({}, { failed }),
    }),
    CheckedAgain: (_, { props }) => ({
      command: WorkbenchScenarios.refresh({
        project: props.project,
        worktree: props.worktree,
      }),
    }),
    Returned: (_, { props }) => ({
      command: Router.replace(
        routes.Workbench.Worktree.Tests({
          project: props.project,
          worktree: props.worktree,
          group: props.group,
        }),
      ),
    }),
    Refused: ({ message }) => ({ model: { refused: message } }),
  },
  data: {
    projects: WorkbenchProjects.read(() => ({})),
    apps: WorkbenchApps.read(({ props }) => ({
      project: props.project,
      worktree: props.worktree,
    })),
    instances: WorkbenchInstances.read(() => ({})),
    browsers: WorkbenchBrowsers.read(() => ({})),
    sessions: KabukiSessions.read(() => ({})),
    scenarios: WorkbenchScenarios.read(({ props }) => ({
      project: props.project,
      worktree: props.worktree,
    })),
    runs: WorkbenchScenarioRuns.read(() => ({})),
  },
});

export const TestsView = View.make(Tests, (self) => <Body {...self} />);
