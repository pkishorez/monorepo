import {
  keep,
  play,
  playChosen,
  prepare,
  settle,
  stop,
} from './effects/index.js';
import { ScenariosShape } from './shape.js';
import type { Batch, Chosen, Run } from './shape.js';

const runOf = (
  { id, project, worktree, scenario, name }: Chosen,
  how: Pick<Run, 'status' | 'startedAt'> &
    Partial<Pick<Run, 'problem' | 'endedAt' | 'copy'>>,
): Run => ({
  id,
  project,
  worktree,
  scenario,
  name,
  problem: null,
  endedAt: null,
  steps: [],
  copy: null,
  ...how,
});

const endedAt = (
  run: Run,
  status: 'Passed' | 'Failed' | 'Stopped',
  problem: string | null,
  now: number,
): Run => ({
  ...run,
  status,
  problem,
  endedAt: now,
  steps: run.steps.map((step) =>
    step.status === 'Playing' ? { ...step, status, endedAt: now } : step,
  ),
});

const withRuns = (all: ReadonlyArray<Run>, more: ReadonlyArray<Run>) => [
  ...all.filter(({ id }) => !more.some((run) => run.id === id)),
  ...more,
];

const notPlayed = (waiting: ReadonlyArray<Batch>, now: number) =>
  waiting
    .flatMap(({ chosen }) => chosen)
    .map((one) =>
      runOf(one, {
        status: 'Stopped',
        problem: 'Not played: the one before it did not pass.',
        startedAt: now,
        endedAt: now,
      }),
    );

const keepIn = ({ chosen }: Batch, runs: ReadonlyArray<Run>) =>
  keep({
    kept: chosen.flatMap(({ id, folder }) =>
      runs.filter((run) => run.id === id).map((run) => ({ folder, run })),
    ),
  });

export const Scenarios = ScenariosShape.build({
  init: () => ({
    model: { waiting: [], ended: [] },
    state: { _tag: 'Idle' },
  }),
  operations: { play: playChosen, stop, settle },
  states: {
    Idle: {
      on: {
        Chose: ({ batches, now }) => {
          const [batch, ...waiting] = batches;
          return batch === undefined
            ? {}
            : {
                model: { waiting },
                state: { _tag: 'Preparing', batch, startedAt: now },
              };
        },
      },
    },
    Preparing: {
      on: {
        Chose: ({ batches }, { model }) => ({
          model: { waiting: [...model.waiting, ...batches] },
        }),
        Prepared: ({ copy }, { state: { batch, startedAt } }) => ({
          state: {
            _tag: 'Playing',
            batch,
            startedAt,
            runs: batch.chosen.map((one) =>
              runOf(one, { status: 'Playing', startedAt, copy }),
            ),
          },
        }),
        NotPrepared: (
          { problem, now },
          { model, state: { batch, startedAt } },
        ) => {
          const runs = batch.chosen.map((one) =>
            runOf(one, {
              status: 'Failed',
              problem,
              startedAt,
              endedAt: now,
            }),
          );
          return {
            model: {
              waiting: [],
              ended: withRuns(model.ended, [
                ...runs,
                ...notPlayed(model.waiting, now),
              ]),
            },
            state: { _tag: 'Idle' },
            command: keepIn(batch, runs),
          };
        },
        StopAsked: ({ now }, { model, state: { batch, startedAt } }) => {
          const runs = batch.chosen.map((one) =>
            runOf(one, { status: 'Stopped', startedAt, endedAt: now }),
          );
          return {
            model: {
              waiting: [],
              ended: withRuns(model.ended, [
                ...runs,
                ...notPlayed(model.waiting, now),
              ]),
            },
            state: { _tag: 'Idle' },
            command: keepIn(batch, runs),
          };
        },
      },
      workers: {
        prepare: {
          each: ({ state }) => [
            `${state.batch.chosen[0].id}@${state.startedAt}`,
          ],
          run: prepare,
        },
      },
    },
    Playing: {
      on: {
        Chose: ({ batches }, { model }) => ({
          model: { waiting: [...model.waiting, ...batches] },
        }),
        StepBegan: ({ id, name, now }, { state }) => ({
          state: {
            ...state,
            runs: state.runs.map((run) =>
              run.id === id
                ? {
                    ...run,
                    steps: [
                      ...run.steps,
                      {
                        name,
                        status: 'Playing',
                        problem: null,
                        startedAt: now,
                        endedAt: null,
                        pictures: [],
                      },
                    ],
                  }
                : run,
            ),
          },
        }),
        StepEnded: ({ id, problem, pictures, now }, { state }) => ({
          state: {
            ...state,
            runs: state.runs.map((run) =>
              run.id === id
                ? {
                    ...run,
                    steps: run.steps.map((step) =>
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
                  }
                : run,
            ),
          },
        }),
        Ended: ({ id, problem, now }, { model, state }) => {
          const runs = state.runs.map((run) =>
            run.id === id && run.status === 'Playing'
              ? endedAt(
                  run,
                  problem === null ? 'Passed' : 'Failed',
                  problem,
                  now,
                )
              : run,
          );
          const command = keepIn(
            state.batch,
            runs.filter((run) => run.id === id),
          );
          if (runs.some(({ status }) => status === 'Playing'))
            return { state: { ...state, runs }, command };
          const isPassed = runs.every(({ status }) => status === 'Passed');
          const [next, ...waiting] = isPassed ? model.waiting : [];
          const dropped = isPassed ? [] : model.waiting;
          return {
            model: {
              waiting,
              ended: withRuns(model.ended, [
                ...runs,
                ...notPlayed(dropped, now),
              ]),
            },
            state:
              next === undefined
                ? { _tag: 'Idle' }
                : { _tag: 'Preparing', batch: next, startedAt: now },
            command,
          };
        },
        StopAsked: ({ now }, { model, state }) => {
          const runs = state.runs.map((run) =>
            run.status === 'Playing' ? endedAt(run, 'Stopped', null, now) : run,
          );
          return {
            model: {
              waiting: [],
              ended: withRuns(model.ended, [
                ...runs,
                ...notPlayed(model.waiting, now),
              ]),
            },
            state: { _tag: 'Idle' },
            command: keepIn(state.batch, runs),
          };
        },
      },
      workers: {
        play: {
          each: ({ state }) =>
            state.runs
              .filter(({ status }) => status === 'Playing')
              .map(({ id }) => id),
          run: play,
        },
      },
    },
  },
});
