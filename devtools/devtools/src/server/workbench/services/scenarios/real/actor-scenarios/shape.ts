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
});

export const Step = ScenarioStep;

export const Run = ScenarioRun;

export const Batch = Schema.Struct({
  since: Schema.Number,
  tree: Schema.NullOr(Schema.String),
  rebuild: Schema.Boolean,
  chosen: Schema.NonEmptyArray(Chosen),
});

const now = Schema.Number;

const id = Schema.String.annotate({
  examples: ['shop/main/a', 'shop/main/b'],
});

export const ScenariosShape = Actor.define('Scenarios', {
  description:
    'Plays Scenarios on the running apps of their worktree, a Batch at a time: those of one Section, all together',
  requires: [Addresses, Browsers, Instances, Player],
  model: { waiting: Schema.Array(Batch), ended: Schema.Array(Run) },
  state: {
    Idle: {},
    Playing: { batch: Batch, runs: Schema.Array(Run) },
  },
  message: {
    Chose: { batches: Schema.Array(Batch), now },
    StepBegan: { id, name: Schema.String, now },
    StepEnded: {
      id,
      problem: Schema.NullOr(Schema.String),
      pictures: Schema.Array(ScenarioPicture),
      now,
    },
    Ended: { id, problem: Schema.NullOr(Schema.String), now },
    StopAsked: { now },
  },
  operations: {
    play: { args: { batches: Schema.Array(Batch) }, result: Schema.Void },
    stop: { args: {}, result: Schema.Void },
    settle: {
      args: { runs: Schema.Array(Schema.String) },
      result: Schema.Void,
    },
  },
});

export type Chosen = typeof Chosen.Type;
export type Batch = typeof Batch.Type;
export type Run = typeof Run.Type;
export type Step = typeof Step.Type;
