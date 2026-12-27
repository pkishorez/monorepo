import {
  keep,
  play,
  playChosen,
  prepare,
  settle,
  stop,
} from './effects/index.js';
import { ScenariosShape } from './shape.js';
import type { Chosen, Run, Step } from './shape.js';

const isAt = (startedAt: number, { id }: Chosen) => `${id}@${startedAt}`;

const ended = (
  chosen: Chosen,
  startedAt: number,
  how: Pick<Run, 'status' | 'problem' | 'endedAt' | 'steps' | 'copy'>,
): Run => ({
  id: chosen.id,
  project: chosen.project,
  worktree: chosen.worktree,
  scenario: chosen.scenario,
  name: chosen.name,
  startedAt,
  ...how,
});

const withRuns = (all: ReadonlyArray<Run>, more: ReadonlyArray<Run>) => [
  ...all.filter(({ id }) => !more.some((run) => run.id === id)),
  ...more,
];

const notPlayed = (waiting: ReadonlyArray<Chosen>, now: number) =>
  waiting.map((chosen) =>
    ended(chosen, now, {
      status: 'Stopped',
      problem: 'Not played: the one before it did not pass.',
      endedAt: now,
      steps: [],
      copy: null,
    }),
  );

const cutOff = (
  steps: ReadonlyArray<Step>,
  status: 'Failed' | 'Stopped',
  endedAt: number,
) =>
  steps.map((step) =>
    step.status === 'Playing' ? { ...step, status, endedAt } : step,
  );

export const Scenarios = ScenariosShape.build({
  init: () => ({
    model: { waiting: [], ended: [] },
    state: { _tag: 'Idle' },
  }),
  operations: { play: playChosen, stop, settle },
  states: {
    Idle: {
      on: {
        Chose: ({ chosen, now }) => {
          const [first, ...waiting] = chosen;
          return first === undefined
            ? {}
            : {
                model: { waiting },
                state: { _tag: 'Preparing', chosen: first, startedAt: now },
              };
        },
      },
    },
    Preparing: {
      on: {
        Chose: ({ chosen }, { model }) => ({
          model: { waiting: [...model.waiting, ...chosen] },
        }),
        Prepared: ({ copy }, { state }) => ({
          state: {
            _tag: 'Playing',
            chosen: state.chosen,
            startedAt: state.startedAt,
            steps: [],
            copy,
          },
        }),
        Ended: ({ problem, now }, { model, state }) => {
          const run = ended(state.chosen, state.startedAt, {
            status: 'Failed',
            problem,
            endedAt: now,
            steps: [],
            copy: null,
          });
          return {
            model: {
              waiting: [],
              ended: withRuns(model.ended, [
                run,
                ...notPlayed(model.waiting, now),
              ]),
            },
            state: { _tag: 'Idle' },
            command: keep({ folder: state.chosen.folder, run }),
          };
        },
        StopAsked: ({ now }, { model, state }) => {
          const run = ended(state.chosen, state.startedAt, {
            status: 'Stopped',
            problem: null,
            endedAt: now,
            steps: [],
            copy: null,
          });
          return {
            model: {
              waiting: [],
              ended: withRuns(model.ended, [
                run,
                ...notPlayed(model.waiting, now),
              ]),
            },
            state: { _tag: 'Idle' },
            command: keep({ folder: state.chosen.folder, run }),
          };
        },
      },
      workers: {
        prepare: {
          each: ({ state }) => [isAt(state.startedAt, state.chosen)],
          run: prepare,
        },
      },
    },
    Playing: {
      on: {
        Chose: ({ chosen }, { model }) => ({
          model: { waiting: [...model.waiting, ...chosen] },
        }),
        StepBegan: ({ name, now }, { state }) => ({
          state: {
            ...state,
            steps: [
              ...state.steps,
              {
                name,
                status: 'Playing',
                problem: null,
                startedAt: now,
                endedAt: null,
                pictures: [],
              },
            ],
          },
        }),
        StepEnded: ({ problem, pictures, now }, { state }) => ({
          state: {
            ...state,
            steps: state.steps.map((step) =>
              step.status === 'Playing'
                ? {
                    ...step,
                    status: problem === null ? 'Passed' : 'Failed',
                    problem,
                    endedAt: now,
                    pictures,
                  }
                : step,
            ),
          },
        }),
        Ended: ({ problem, now }, { model, state }) => {
          const run = ended(state.chosen, state.startedAt, {
            status: problem === null ? 'Passed' : 'Failed',
            problem,
            endedAt: now,
            steps: cutOff(state.steps, 'Failed', now),
            copy: state.copy,
          });
          const [next, ...waiting] = problem === null ? model.waiting : [];
          const dropped = problem === null ? [] : model.waiting;
          return {
            model: {
              waiting,
              ended: withRuns(model.ended, [run, ...notPlayed(dropped, now)]),
            },
            state:
              next === undefined
                ? { _tag: 'Idle' }
                : { _tag: 'Preparing', chosen: next, startedAt: now },
            command: keep({ folder: state.chosen.folder, run }),
          };
        },
        StopAsked: ({ now }, { model, state }) => {
          const run = ended(state.chosen, state.startedAt, {
            status: 'Stopped',
            problem: null,
            endedAt: now,
            steps: cutOff(state.steps, 'Stopped', now),
            copy: state.copy,
          });
          return {
            model: {
              waiting: [],
              ended: withRuns(model.ended, [
                run,
                ...notPlayed(model.waiting, now),
              ]),
            },
            state: { _tag: 'Idle' },
            command: keep({ folder: state.chosen.folder, run }),
          };
        },
      },
      workers: {
        play: {
          each: ({ state }) => [isAt(state.startedAt, state.chosen)],
          run: play,
        },
      },
    },
  },
});
