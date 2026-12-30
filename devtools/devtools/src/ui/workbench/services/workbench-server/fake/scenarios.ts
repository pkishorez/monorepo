import type {
  Browser,
  Instance,
  Scenario,
  ScenarioRun,
  ScenarioStep,
  WorktreeAt,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import { browserIn, instance, PHONE_PICTURE, PICTURE } from './ada.js';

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
      about: 'Sign in, and Connect opens on a first Computer.',
      group: 'connect',
      section: STARTING,
    },
    {
      id: 'add-an-app',
      name: 'Add an App',
      about: 'Choose Todos, and it runs on your Computer.',
      group: 'connect',
      section: STARTING,
    },
    {
      id: 'sign-out',
      name: 'Sign out',
      about: 'Nothing of yours stays on the device.',
      group: 'connect',
      section: CLEANING,
    },
  ],
};

const ON_LAPTOP = { file: PICTURE, browser: 'Laptop', kind: 'Chrome' } as const;

const ON_PHONE = {
  file: PHONE_PICTURE,
  browser: 'Phone',
  kind: 'Safari',
} as const;

const START = Date.UTC(2026, 0, 5, 9);

const TOOK = 20_000;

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
  askedAt: START,
  startedAt: null,
  endedAt: null,
  steps: [],
  ...given,
});

const CLICK_FAILED = 'Nothing on the page is called “Add Todos”.';

const playing = (run: ScenarioRun, now: number): ScenarioRun => ({
  ...run,
  status: 'Playing',
  startedAt: now,
  steps: [
    step('Sign in as Ada', now, {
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
          pictures: [ON_LAPTOP, ON_PHONE],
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
  now: number,
) => {
  const isBusy = all.some(isLive);
  const first = isBusy ? undefined : chosen[0]?.section.id;
  const asked = chosen.map((one) => {
    const run = runIn(at, one, { askedAt: now });
    return one.section.id === first ? playing(run, now) : run;
  });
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
  const endedAt = (first?.startedAt ?? START) + TOOK;
  return all.map((run): ScenarioRun => {
    if (run === first)
      return {
        ...run,
        status,
        problem,
        endedAt,
        steps: run.steps.map((one) => ({
          ...one,
          status,
          problem,
          endedAt,
          pictures: [ON_LAPTOP],
        })),
      };
    return run.status === 'Waiting' && others.length === 0
      ? playing(run, endedAt)
      : run;
  });
};

export const withAllStopped = (all: ReadonlyArray<ScenarioRun>) =>
  all.map((run) =>
    isLive(run)
      ? {
          ...run,
          status: 'Stopped' as const,
          endedAt: run.startedAt ?? run.askedAt,
        }
      : run,
  );

interface Running {
  readonly instances: ReadonlyArray<Instance>;
  readonly browsers: ReadonlyArray<Browser>;
}

export const withAppsOfTests = (
  { instances, browsers }: Running,
  runs: ReadonlyArray<ScenarioRun>,
): Running => {
  const live = runs.find(isLive);
  const kept = instances.filter(({ isForTests }) => !isForTests);
  const keptBrowsers = browsers.filter(({ scenario }) => scenario === null);
  if (live === undefined)
    return {
      instances: kept.map((one) => ({ ...one, usedBy: [] })),
      browsers: keptBrowsers,
    };
  const { project, worktree, id } = live;
  const copy = instance(
    `${project} ${worktree}`,
    'connect-ui-to-update',
    'Running',
    { app: 'connect/ui-to-update', isForTests: true, usedBy: [id] },
  );
  return {
    instances: [
      ...kept.map((one) =>
        one.project === project &&
        one.worktree === worktree &&
        one.app === 'connect/cloud'
          ? { ...one, usedBy: [id] }
          : one,
      ),
      copy,
    ],
    browsers: [
      ...keptBrowsers,
      {
        ...browserIn(copy, { number: 2, kind: 'Chrome' }, 'Open'),
        scenario: id,
      },
    ],
  };
};
