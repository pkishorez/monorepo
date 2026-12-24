import type { InstanceOf } from '@kestack/kabuki/types';
import { jobName, nextStep } from '../../shared/index.ts';
import type { Step } from '../../../rpc/library/contract/index.ts';
import { keep, operations, remove, work } from './effects.ts';
import { ItemShape } from './shape.ts';

type Item = InstanceOf<typeof ItemShape>;
type Facts = Item['model']['facts'];

const NOTED: ReadonlyArray<Step> = ['Listen', 'Cut', 'Summarise'];

const settled = (facts: Facts): Item['state'] => {
  const step = nextStep(facts);
  return step === null ? { _tag: 'Ready' } : { _tag: 'Waiting', step };
};

const settle = (facts: Facts) => ({
  model: { facts },
  state: settled(facts),
  emit: {
    _tag: 'Needed' as const,
    step: nextStep(facts),
    working: false,
  },
});

const added = (facts: Facts, step: Step, found: Partial<Facts>): Facts => ({
  ...facts,
  ...found,
  notes: facts.notes + (NOTED.includes(step) ? 1 : 0),
});

const goAway = {
  state: { _tag: 'Removing' as const },
  emit: { _tag: 'Needed' as const, step: null, working: false },
};

export const Item = ItemShape.build({
  init: ({ row: { status, ...facts }, isKept }) => ({
    model: { facts, kept: isKept ? { ...facts, status } : null },
    state:
      status._tag === 'Deleting'
        ? { _tag: 'Removing' }
        : status._tag === 'Failed'
          ? status
          : settled(facts),
  }),
  operations,
  on: {
    RowKept: ({ row }) => ({ model: { kept: row } }),
  },
  workers: {
    keep: { run: keep },
    work: {
      each: ({ state }) =>
        state._tag === 'Working' || state._tag === 'Stopping'
          ? [state.step]
          : [],
      run: work,
    },
  },
  states: {
    Waiting: {
      on: {
        Started: (_, { props, state }) =>
          props.turn
            ? {
                state: {
                  _tag: 'Working',
                  step: state.step,
                  progress: 0,
                  getting: null,
                },
                emit: { _tag: 'Needed', step: state.step, working: true },
              }
            : {},
        SettingsChosen: ({ settings }, { model }) =>
          settle({ ...model.facts, settings }),
        DeleteAsked: () => goAway,
      },
      workers: {
        start: {
          while: ({ props }) => props.turn,
          run: (self) => self.send({ _tag: 'Started' }),
        },
      },
    },
    Working: {
      on: {
        Progressed: ({ progress, getting }, { state }) => ({
          state: { ...state, progress, getting },
        }),
        StepDone: ({ found }, { model, state }) =>
          settle(added(model.facts, state.step, found)),
        StepFailed: ({ why }, { state }) => ({
          state: { _tag: 'Failed', step: state.step, why },
          emit: { _tag: 'Needed', step: null, working: false },
        }),
        ToolLost: ({ tool, state: lost }, { state }) => ({
          state: { _tag: 'Waiting', step: state.step },
          emit: { _tag: 'ToolLost', tool, state: lost },
        }),
        SettingsChosen: ({ settings }, { model, state }) => {
          const facts = { ...model.facts, settings };
          return jobName(nextStep(facts), settings) ===
            jobName(state.step, model.facts.settings)
            ? { model: { facts } }
            : {
                model: { facts },
                state: { _tag: 'Stopping', step: state.step, next: 'Settle' },
              };
        },
        DeleteAsked: (_, { state }) => ({
          state: { _tag: 'Stopping', step: state.step, next: 'Remove' },
        }),
      },
    },
    Stopping: {
      on: {
        StepDone: ({ found }, { model, state }) =>
          state.next === 'Remove'
            ? goAway
            : settle(added(model.facts, state.step, found)),
        StepFailed: (_, { model, state }) =>
          state.next === 'Remove' ? goAway : settle(model.facts),
        ToolLost: (_, { model, state }) =>
          state.next === 'Remove' ? goAway : settle(model.facts),
        StepStopped: (_, { model, state }) =>
          state.next === 'Remove' ? goAway : settle(model.facts),
        SettingsChosen: ({ settings }, { model }) => ({
          model: { facts: { ...model.facts, settings } },
        }),
        DeleteAsked: (_, { state }) => ({
          state: { _tag: 'Stopping', step: state.step, next: 'Remove' },
        }),
      },
    },
    Failed: {
      on: {
        RetryAsked: (_, { model }) => settle(model.facts),
        SettingsChosen: ({ settings }, { model }) =>
          settle({ ...model.facts, settings }),
        DeleteAsked: () => goAway,
      },
    },
    Ready: {
      on: {
        SettingsChosen: ({ settings }, { model }) =>
          settle({ ...model.facts, settings }),
        DeleteAsked: () => goAway,
      },
    },
    Removing: {
      on: { Removed: () => ({ emit: { _tag: 'Gone' } }) },
      workers: { remove: { run: remove } },
    },
  },
});
