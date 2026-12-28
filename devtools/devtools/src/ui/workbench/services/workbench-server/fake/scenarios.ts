import type {
  Scenario,
  ScenarioRun,
  ScenarioStep,
  WorktreeAt,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import { PICTURE } from './ada.js';

export const SCENARIOS: Readonly<Record<string, ReadonlyArray<Scenario>>> = {
  monorepo: [
    { id: 'add-an-app', name: 'Add an App', group: 'connect' },
    { id: 'first-time', name: 'First time', group: 'connect' },
    { id: 'sign-out', name: 'Sign out', group: 'connect' },
  ],
};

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
  pictures: [PICTURE],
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
  copy: null,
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
  copy: 'main',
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
          pictures: [PICTURE, PICTURE],
        }),
      ],
      copy: 'main',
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
      copy: 'main',
    },
  ),
];

const isLive = ({ status }: ScenarioRun) =>
  status === 'Waiting' || status === 'Preparing' || status === 'Playing';

export const withPlayed = (
  all: ReadonlyArray<ScenarioRun>,
  at: WorktreeAt,
  chosen: ReadonlyArray<Scenario>,
) => {
  const asked = chosen.map((one, index) =>
    index === 0 && !all.some(isLive) ? playing(runIn(at, one)) : runIn(at, one),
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
  const next = all.find((run) => run.status === 'Waiting');
  return all.map((run): ScenarioRun => {
    if (run.status === 'Playing')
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
          pictures: [PICTURE],
        })),
      };
    if (run.status !== 'Waiting') return run;
    if (problem !== null)
      return {
        ...run,
        status: 'Stopped',
        problem: 'Not played: the one before it did not pass.',
      };
    return run === next ? playing(run) : run;
  });
};

export const withAllStopped = (all: ReadonlyArray<ScenarioRun>) =>
  all.map((run) =>
    isLive(run) ? { ...run, status: 'Stopped' as const, endedAt: START } : run,
  );
