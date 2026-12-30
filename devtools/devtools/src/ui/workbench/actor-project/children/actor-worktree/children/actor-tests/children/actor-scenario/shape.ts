import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  PlayScenarios,
  StopScenarios,
  WorkbenchScenarioRuns,
  WorkbenchScenarios,
} from '../../../../../../../replica/index.js';
import { WorkbenchServer } from '../../../../../../../services/workbench-server/contract/index.js';

export const ScenarioShape = Actor.define('Scenario', {
  description:
    'One Scenario: what its last run did, step by step, with a picture of each',
  requires: [
    WorkbenchServer,
    ...Replica.requires(
      WorkbenchScenarios,
      WorkbenchScenarioRuns,
      PlayScenarios,
      StopScenarios,
    ),
  ],
  props: {
    project: Schema.String,
    worktree: Schema.String,
    group: Schema.String,
    scenario: Schema.String,
  },
  data: {
    scenarios: WorkbenchScenarios.data,
    runs: WorkbenchScenarioRuns.data,
  },
  model: { refused: Schema.NullOr(Schema.String) },
  message: {
    Played: Schema.Struct({
      rebuild: Schema.Boolean,
      keepOpen: Schema.Boolean,
    }).annotate({
      title: 'Play it',
      description:
        'Plays this Scenario on the running apps of this worktree. With rebuild, each app it uses is built and started again, even when no code changed. With keepOpen, what it opened stays open to look at',
    }),
    Stopped: Schema.Struct({}).annotate({
      title: 'Stop',
      description: 'Stops the Scenario that plays and those that wait',
    }),
    Refused: {
      message: Schema.String.annotate({
        examples: ['DevTools isn’t running.'],
      }),
    },
  },
});
