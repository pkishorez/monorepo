import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  ScenarioPicture,
  ScenarioRun,
  ScenarioStep,
} from '../../../../rpc/workbench/contract/index.js';
import { Browsers } from '../../../browsers/contract/index.js';
import { Addresses } from '../../../addresses/contract/index.js';
import { Instances } from '../../../instances/contract/index.js';
import { Player } from '../../../player/contract/index.js';

export const Chosen = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  worktree: Schema.String,
  scenario: Schema.String,
  name: Schema.String,
  path: Schema.String,
  file: Schema.String,
  folder: Schema.String,
  since: Schema.Number,
  tree: Schema.NullOr(Schema.String),
  rebuild: Schema.Boolean,
});

export const Step = ScenarioStep;

export const Run = ScenarioRun;

const now = Schema.Number;

const id = Schema.String.annotate({
  examples: ['shop/main/a', 'shop/main/b'],
});

export const ScenariosShape = Actor.define('Scenarios', {
  description:
    'Plays Scenarios on the running apps of their worktree, up to a limit at a time',
  requires: [Addresses, Browsers, Instances, Player],
  input: { limit: Schema.Number },
  model: {
    limit: Schema.Number,
    waiting: Schema.Array(Chosen),
    keeping: Schema.Array(Schema.String),
    ended: Schema.Array(Run),
  },
  state: {
    Idle: {},
    Playing: { active: Schema.Array(Chosen), runs: Schema.Array(Run) },
  },
  message: {
    Chose: { chosen: Schema.Array(Chosen), now },
    StepBegan: { id, name: Schema.String, now },
    StepEnded: {
      id,
      problem: Schema.NullOr(Schema.String),
      pictures: Schema.Array(ScenarioPicture),
      now,
    },
    Ended: { id, problem: Schema.NullOr(Schema.String), now },
    Kept: { ids: Schema.Array(Schema.String) },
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
