import {
  cleanUpAfter,
  keep,
  play,
  playChosen,
  settle,
  stop,
} from './effects/index.js';
import { ScenariosShape } from './shape.js';
import type { Chosen, Run } from './shape.js';

const runOf = (
  { id, project, worktree, scenario, name, since }: Chosen,
  how: Pick<Run, 'status' | 'startedAt'> & Partial<Pick<Run, 'endedAt'>>,
): Run => ({
  id,
  project,
  worktree,
  scenario,
  name,
  askedAt: since,
  problem: null,
  endedAt: null,
  steps: [],
  ...how,
});

const unique = (
  chosen: ReadonlyArray<Chosen>,
  taken: ReadonlyArray<Chosen>,
) => {
  const seen = new Set(taken.map(({ id }) => id));
  return chosen.filter(({ id }) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

const fill = (
  active: ReadonlyArray<Chosen>,
  runs: ReadonlyArray<Run>,
  waiting: ReadonlyArray<Chosen>,
  limit: number,
  now: number,
) => {
  const isOneByOne = [...active, ...waiting].some(({ oneByOne }) => oneByOne);
  const most = isOneByOne ? 1 : Math.max(1, limit);
  const free = Math.max(0, most - active.length);
  const starting = waiting.slice(0, free);
  const nextActive = [...active, ...starting];
  const nextRuns = [
    ...runs,
    ...starting.map((one) => runOf(one, { status: 'Playing', startedAt: now })),
  ];
  return {
    waiting: waiting.slice(free),
    state:
      nextActive.length === 0
        ? ({ _tag: 'Idle' } as const)
        : ({ _tag: 'Playing', active: nextActive, runs: nextRuns } as const),
  };
};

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

const notPlayed = (waiting: ReadonlyArray<Chosen>, now: number) =>
  waiting.map((one) =>
    runOf(one, {
      status: 'Stopped',
      startedAt: now,
      endedAt: now,
    }),
  );

const keepIn = (chosen: ReadonlyArray<Chosen>, runs: ReadonlyArray<Run>) =>
  keep({
    kept: chosen.flatMap(({ id, folder }) =>
      runs.filter((run) => run.id === id).map((run) => ({ folder, run })),
    ),
  });

export const Scenarios = ScenariosShape.build({
  init: ({ limit }) => ({
    model: { limit, waiting: [], keeping: [], ended: [] },
    state: { _tag: 'Idle' },
  }),
  operations: { play: playChosen, stop, settle },
  on: {
    Kept: ({ ids }, { model }) => ({
      model: { keeping: model.keeping.filter((one) => !ids.includes(one)) },
    }),
  },
  states: {
    Idle: {
      on: {
        Chose: ({ chosen, now }, { model }) => {
          const fresh = unique(chosen, []);
          if (fresh.length === 0) return {};
          const { waiting, state } = fill([], [], fresh, model.limit, now);
          return { model: { waiting }, state };
        },
      },
    },
    Playing: {
      on: {
        Chose: ({ chosen, now }, { model, state }) => {
          const fresh = unique(chosen, [...state.active, ...model.waiting]);
          if (fresh.length === 0) return {};
          const { waiting, state: next } = fill(
            state.active,
            state.runs,
            [...model.waiting, ...fresh],
            model.limit,
            now,
          );
          return { model: { waiting }, state: next };
        },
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
          const done = state.runs.find((run) => run.id === id);
          if (done === undefined) return {};
          const finished = endedAt(
            done,
            problem === null ? 'Passed' : 'Failed',
            problem,
            now,
          );
          const command = keepIn(state.active, [finished]);
          const { waiting, state: next } = fill(
            state.active.filter((one) => one.id !== id),
            state.runs.filter((one) => one.id !== id),
            model.waiting,
            model.limit,
            now,
          );
          return {
            model: {
              waiting,
              keeping: [...model.keeping, finished.id],
              ended: withRuns(model.ended, [finished]),
            },
            state: next,
            command,
          };
        },
        StopAsked: ({ now }, { model, state }) => {
          const runs = state.runs.map((run) =>
            endedAt(run, 'Stopped', null, now),
          );
          return {
            model: {
              waiting: [],
              keeping: [...model.keeping, ...runs.map(({ id }) => id)],
              ended: withRuns(model.ended, [
                ...runs,
                ...notPlayed(model.waiting, now),
              ]),
            },
            state: { _tag: 'Idle' },
            command: keepIn(state.active, runs),
          };
        },
      },
      workers: {
        play: {
          each: ({ state }) => state.runs.map(({ id }) => id),
          run: play,
        },
        cleanUpAfter: {
          each: ({ state, model }) => [
            ...new Set(
              [...state.active, ...model.waiting].map(({ play }) => play),
            ),
          ],
          run: cleanUpAfter,
        },
      },
    },
  },
});
