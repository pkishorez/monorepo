import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import {
  PlayScenarios,
  StopScenarios,
  WorkbenchScenarioRuns,
  WorkbenchScenarios,
} from '../../../../../replica/index.js';
import { WorkbenchServer } from '../../../../../services/workbench-server/contract/index.js';

export const TestsShape = Actor.define('Tests', {
  description:
    'The Scenarios of one worktree: what each did last, and playing them on a copy of its code',
  requires: [
    Navigation,
    WorkbenchServer,
    ...Replica.requires(
      WorkbenchScenarios,
      WorkbenchScenarioRuns,
      PlayScenarios,
      StopScenarios,
    ),
  ],
  props: { project: Schema.String, worktree: Schema.String },
  data: {
    scenarios: WorkbenchScenarios.data,
    runs: WorkbenchScenarioRuns.data,
  },
  model: { refused: Schema.NullOr(Schema.String) },
  message: {
    Played: Schema.Struct({
      scenarios: Schema.Array(Schema.String).annotate({
        examples: [['first-time']],
      }),
    }).annotate({
      title: 'Play Scenarios',
      description:
        'Plays these Scenarios by their ids, one after another, on a copy of this worktree’s code with nothing kept from before',
    }),
    Stopped: Schema.Struct({}).annotate({
      title: 'Stop',
      description: 'Stops the Scenario that plays and those that wait',
    }),
    CheckedAgain: Schema.Struct({}).annotate({
      title: 'Check again',
      description: 'Reads this worktree’s Scenarios again',
    }),
    Returned: Schema.Struct({}).annotate({
      title: 'Go back to the tests',
      description: 'Closes the view of one Scenario, which goes on playing',
    }),
    Refused: {
      message: Schema.String.annotate({
        examples: ['DevTools isn’t running.'],
      }),
    },
  },
});
