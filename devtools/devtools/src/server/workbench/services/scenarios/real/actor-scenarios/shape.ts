import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  ScenarioRun,
  ScenarioStep,
} from '../../../../rpc/workbench/contract/index.js';
import { Browsers } from '../../../browsers/contract/index.js';
import { Addresses } from '../../../addresses/contract/index.js';
import { Copies } from '../../../copies/contract/index.js';
import { Instances } from '../../../instances/contract/index.js';
import { Player } from '../../../player/contract/index.js';
import { Processes } from '../../../processes/contract/index.js';
import { Projects } from '../../../projects/contract/index.js';

export const Chosen = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  worktree: Schema.String,
  scenario: Schema.String,
  name: Schema.String,
  path: Schema.String,
  file: Schema.String,
  prepare: Schema.NullOr(Schema.String),
  commit: Schema.String,
  copy: Schema.String,
  folder: Schema.String,
});

export const Step = ScenarioStep;

export const Run = ScenarioRun;

const now = Schema.Number;

const Playing = {
  chosen: Chosen,
  startedAt: Schema.Number,
  steps: Schema.Array(Step),
};

export const ScenariosShape = Actor.define('Scenarios', {
  description:
    'Plays Scenarios one at a time, each on a clean copy of its worktree, and stops at the first that fails',
  requires: [
    Addresses,
    Browsers,
    Copies,
    Instances,
    Player,
    Processes,
    Projects,
  ],
  model: { waiting: Schema.Array(Chosen), ended: Schema.Array(Run) },
  state: {
    Idle: {},
    Preparing: { chosen: Chosen, startedAt: Schema.Number },
    Playing: { ...Playing, copy: Schema.String },
  },
  message: {
    Chose: { chosen: Schema.Array(Chosen), now },
    Prepared: { copy: Schema.String },
    StepBegan: { name: Schema.String, now },
    StepEnded: {
      problem: Schema.NullOr(Schema.String),
      pictures: Schema.Array(Schema.String),
      now,
    },
    Ended: { problem: Schema.NullOr(Schema.String), now },
    StopAsked: { now },
  },
  operations: {
    play: { args: { chosen: Schema.Array(Chosen) }, result: Schema.Void },
    stop: { args: {}, result: Schema.Void },
    settle: {
      args: { runs: Schema.Array(Schema.String) },
      result: Schema.Void,
    },
  },
});

export type Chosen = typeof Chosen.Type;
export type Run = typeof Run.Type;
export type Step = typeof Step.Type;
