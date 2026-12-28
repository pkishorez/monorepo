import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  ScenarioRun,
  ScenarioStep,
} from '../../../../rpc/workbench/contract/index.js';
import { Browsers } from '../../../browsers/contract/index.js';
import { Addresses } from '../../../addresses/contract/index.js';
import { Builds } from '../../../builds/contract/index.js';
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

export const Batch = Schema.Struct({
  together: Schema.Boolean,
  rebuild: Schema.Boolean,
  chosen: Schema.NonEmptyArray(Chosen),
});

const now = Schema.Number;

const id = Schema.String.annotate({
  examples: ['shop/main/a', 'shop/main/b'],
});

export const ScenariosShape = Actor.define('Scenarios', {
  description:
    'Plays Scenarios on a copy of their worktree, a Batch at a time: one alone from nothing, or several together on the same apps. Plays no more Batches once one fails',
  requires: [
    Addresses,
    Browsers,
    Builds,
    Copies,
    Instances,
    Player,
    Processes,
    Projects,
  ],
  model: { waiting: Schema.Array(Batch), ended: Schema.Array(Run) },
  state: {
    Idle: {},
    Preparing: { batch: Batch, startedAt: Schema.Number },
    Playing: {
      batch: Batch,
      startedAt: Schema.Number,
      runs: Schema.Array(Run),
    },
  },
  message: {
    Chose: { batches: Schema.Array(Batch), now },
    Prepared: { copy: Schema.String },
    NotPrepared: { problem: Schema.String, now },
    StepBegan: { id, name: Schema.String, now },
    StepEnded: {
      id,
      problem: Schema.NullOr(Schema.String),
      pictures: Schema.Array(Schema.String),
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
