import type {
  Scenario,
  ScenarioRun,
  ScenarioStep,
  WorktreeAt,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import { PICTURE } from './ada.js';

const STARTING = {
  id: 'starting',
  name: 'Getting started',
  about: 'From signed out to an App you use.',
};

const CLEANING = {
  id: 'cleaning-up',
  name: 'Cleaning up',
  about: 'What you leave is gone from this device.',
};

export const SCENARIOS: Readonly<Record<string, ReadonlyArray<Scenario>>> = {
  monorepo: [
    {
      id: 'first-time',
      name: 'First time',
      group: 'connect',
      section: STARTING,
    },
    {
      id: 'add-an-app',
      name: 'Add an App',
      group: 'connect',
      section: STARTING,
    },
    { id: 'sign-out', name: 'Sign out', group: 'connect', section: CLEANING },
  ],
};

const ON_LAPTOP = { file: PICTURE, browser: 'Laptop' };

const PLACE = { project: 'monorepo', worktree: 'feat-workbench' };

const step = (
  name: string,
  startedAt: number,
  given: Partial<ScenarioStep> = {},
): ScenarioStep => ({
  name,
  status: 'Passed',
  problem: null,
  startedAt,
  endedAt: startedAt + 4_000,
  pictures: [ON_LAPTOP],
  ...given,
});

const runIn = (
  { project, worktree }: WorktreeAt,
  { id, name }: Pick<Scenario, 'id' | 'name'>,
  given: Partial<ScenarioRun> = {},
): ScenarioRun => ({
  id: `${project}/${worktree}/${id}`,
  project,
  worktree,
  scenario: id,
  name,
  status: 'Waiting',
  problem: null,
  startedAt: null,
  endedAt: null,
  steps: [],
  ...given,
});

const START = Date.UTC(2026, 0, 5, 9);

const CLICK_FAILED = 'Nothing on the page is called “Add Todos”.';

const playing = (run: ScenarioRun): ScenarioRun => ({
  ...run,
  status: 'Playing',
  startedAt: START,
  steps: [
    step('Sign in as Ada', START, {
      status: 'Playing',
      endedAt: null,
      pictures: [],
    }),
  ],
});

export const SCENARIO_RUNS: ReadonlyArray<ScenarioRun> = [
  runIn(
    PLACE,
    { id: 'first-time', name: 'First time' },
    {
      status: 'Passed',
      startedAt: START,
      endedAt: START + 32_000,
      steps: [
        step('Sign in as Ada', START),
        step('Start Connect on a Computer', START + 4_000, {
          pictures: [ON_LAPTOP, { file: PICTURE, browser: 'Phone' }],
        }),
      ],
    },
  ),
  runIn(
    PLACE,
    { id: 'add-an-app', name: 'Add an App' },
    {
      status: 'Failed',
      problem: CLICK_FAILED,
      startedAt: START,
      endedAt: START + 12_000,
      steps: [
        step('Sign in as Ada', START),
        step('Add Todos', START + 4_000, {
          status: 'Failed',
          problem: CLICK_FAILED,
        }),
      ],
    },
  ),
];

const isLive = ({ status }: ScenarioRun) =>
  status === 'Waiting' || status === 'Playing';

export const withPlayed = (
  all: ReadonlyArray<ScenarioRun>,
  at: WorktreeAt,
  chosen: ReadonlyArray<Scenario>,
) => {
  const isBusy = all.some(isLive);
  const first = isBusy ? undefined : chosen[0]?.section.id;
  const asked = chosen.map((one) =>
    one.section.id === first ? playing(runIn(at, one)) : runIn(at, one),
  );
  return [
    ...all.filter(({ id }) => !asked.some((one) => one.id === id)),
    ...asked,
  ];
};

export const withEnded = (
  all: ReadonlyArray<ScenarioRun>,
  problem: string | null,
) => {
  const status = problem === null ? 'Passed' : 'Failed';
  const [first, ...others] = all.filter((run) => run.status === 'Playing');
  return all.map((run): ScenarioRun => {
    if (run === first)
      return {
        ...run,
        status,
        problem,
        endedAt: START + 20_000,
        steps: run.steps.map((one) => ({
          ...one,
          status,
          problem,
          endedAt: START + 20_000,
          pictures: [ON_LAPTOP],
        })),
      };
    return run.status === 'Waiting' && others.length === 0 ? playing(run) : run;
  });
};

export const withAllStopped = (all: ReadonlyArray<ScenarioRun>) =>
  all.map((run) =>
    isLive(run) ? { ...run, status: 'Stopped' as const, endedAt: START } : run,
  );
