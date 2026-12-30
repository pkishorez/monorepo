import { View } from '@kestack/kabuki/react';
import {
  PlayScenarios,
  StopScenarios,
  WorkbenchScenarioRuns,
  WorkbenchScenarios,
} from '../../../../../../../replica/index.js';
import { ScenarioShape } from './shape.js';
import { Body } from './view/index.js';

const failed = ({ message }: { readonly message: string }) => ({
  _tag: 'Refused' as const,
  message,
});

export const Scenario = ScenarioShape.build({
  init: () => ({ model: { refused: null } }),
  on: {
    Played: ({ rebuild, keepOpen }, { props }) => ({
      model: { refused: null },
      command: PlayScenarios.run(
        {
          project: props.project,
          worktree: props.worktree,
          scenarios: [props.scenario],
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
    Refused: ({ message }) => ({ model: { refused: message } }),
  },
  data: {
    scenarios: WorkbenchScenarios.read(({ props }) => ({
      project: props.project,
      worktree: props.worktree,
    })),
    runs: WorkbenchScenarioRuns.read(() => ({})),
  },
});

export const ScenarioView = View.make(Scenario, (self) => <Body {...self} />);
