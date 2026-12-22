import { Effect } from 'effect';
import { answer, live, settle, stop } from './effects.js';
import { InstanceShape } from './shape.js';

export const Instance = InstanceShape.build({
  init: ({ plan }) => ({
    model: { plan, run: 1 },
    state: { _tag: 'Building' },
  }),
  operations: {
    start: (self, { plan }) =>
      Effect.asVoid(self.send({ _tag: 'StartAsked', plan })),
    stop,
    answer,
    settle,
  },
  workers: {
    life: {
      each: ({ model, state }) =>
        state._tag === 'Building' ||
        state._tag === 'Running' ||
        state._tag === 'Stopping'
          ? [`${model.run}`]
          : [],
      run: live,
    },
  },
  states: {
    Building: {
      on: {
        Built: () => ({ state: { _tag: 'Running', isAnswering: false } }),
        StartAsked: ({ plan }) => ({ state: { _tag: 'Stopping', next: plan } }),
        StopAsked: () => ({ state: { _tag: 'Stopping', next: null } }),
        Ended: ({ problem }) => ({
          state:
            problem === null
              ? { _tag: 'Stopped' }
              : { _tag: 'Failed', problem },
        }),
      },
    },
    Running: {
      on: {
        Answered: () => ({ state: { _tag: 'Running', isAnswering: true } }),
        StartAsked: ({ plan }) => ({ state: { _tag: 'Stopping', next: plan } }),
        StopAsked: () => ({ state: { _tag: 'Stopping', next: null } }),
        Ended: ({ problem }) => ({
          state:
            problem === null
              ? { _tag: 'Stopped' }
              : { _tag: 'Failed', problem },
        }),
      },
    },
    Stopping: {
      on: {
        StartAsked: ({ plan }) => ({ state: { _tag: 'Stopping', next: plan } }),
        StopAsked: () => ({ state: { _tag: 'Stopping', next: null } }),
        Ended: (_, { model, state }) =>
          state.next === null
            ? { state: { _tag: 'Stopped' } }
            : {
                model: { plan: state.next, run: model.run + 1 },
                state: { _tag: 'Building' },
              },
      },
    },
    Stopped: {
      on: {
        StartAsked: ({ plan }, { model }) => ({
          model: { plan, run: model.run + 1 },
          state: { _tag: 'Building' },
        }),
      },
    },
    Failed: {
      on: {
        StartAsked: ({ plan }, { model }) => ({
          model: { plan, run: model.run + 1 },
          state: { _tag: 'Building' },
        }),
        StopAsked: () => ({ state: { _tag: 'Stopped' } }),
      },
    },
  },
});
