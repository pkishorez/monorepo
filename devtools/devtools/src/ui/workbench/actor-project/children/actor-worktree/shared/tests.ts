import type { ReplicaResult } from '@kestack/replica-toolkit';
import { rowsIn } from '../../../../replica/index.js';
import type {
  WorkbenchScenario,
  WorkbenchScenarioRun,
  WorkbenchScenarioSection,
} from '../../../../replica/index.js';
import type { Summary } from '../../../shared/index.js';

interface Seen {
  readonly props: { readonly project: string; readonly worktree: string };
  readonly data: {
    readonly scenarios: {
      readonly value: ReplicaResult<
        { readonly scenarios: ReadonlyArray<WorkbenchScenario> },
        { readonly message: string }
      >;
    };
    readonly runs: {
      readonly value: ReplicaResult<ReadonlyArray<WorkbenchScenarioRun>>;
    };
  };
}

export interface Test {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly group: string;
  readonly section: WorkbenchScenarioSection;
  readonly run: WorkbenchScenarioRun | null;
}

type Status = Pick<Summary, 'tone' | 'text'>;

export const testsIn = (
  { props, data }: Seen,
  group: string | null,
): ReadonlyArray<Test> => {
  const { value } = data.scenarios;
  const runs = rowsIn(data.runs.value).filter(
    ({ project, worktree }) =>
      project === props.project && worktree === props.worktree,
  );
  return value._tag === 'Pending'
    ? []
    : (value.value?.scenarios ?? [])
        .filter((one) => one.group === group)
        .map((one) => ({
          ...one,
          run: runs.find(({ scenario }) => scenario === one.id) ?? null,
        }));
};

export interface TestSection extends WorkbenchScenarioSection {
  readonly tests: ReadonlyArray<Test>;
}

export const testSections = (
  tests: ReadonlyArray<Test>,
): ReadonlyArray<TestSection> =>
  [...new Map(tests.map(({ section }) => [section.id, section])).values()].map(
    (section) => ({
      ...section,
      tests: tests.filter((test) => test.section.id === section.id),
    }),
  );

export const testsUnreadable = ({ data }: Seen) =>
  data.scenarios.value._tag === 'Failure'
    ? data.scenarios.value.error.message
    : null;

export const isLive = ({ run }: Test) =>
  run?.status === 'Waiting' || run?.status === 'Playing';

export const lastPlay = (tests: ReadonlyArray<Test>) => {
  const live = tests.filter(isLive);
  const runs = (one: ReadonlyArray<Test>) =>
    one.flatMap(({ run }) => (run === null ? [] : [run]));
  const askedAt = Math.max(
    ...runs(live.length > 0 ? live : tests).map((run) => run.askedAt),
  );
  return runs(tests).filter((run) => run.askedAt === askedAt);
};

export const runStatus = ({ run }: Test): Status => {
  if (run === null) return { tone: 'idle', text: 'Never played' };
  if (run.status === 'Waiting') return { tone: 'busy', text: 'Waiting…' };
  const last = run.steps.at(-1);
  if (run.status === 'Playing')
    return { tone: 'busy', text: `${last?.name ?? 'Starting its apps'}…` };
  if (run.status === 'Passed') return { tone: 'ready', text: 'Passed' };
  if (run.status === 'Stopped')
    return { tone: 'idle', text: run.problem ?? 'Stopped' };
  const failed = run.steps.find(({ status }) => status === 'Failed');
  return {
    tone: 'failed',
    text: failed === undefined ? 'Failed' : `Failed at “${failed.name}”`,
  };
};

export const lastPictures = ({ run }: Test) =>
  run?.steps.findLast(({ pictures }) => pictures.length > 0)?.pictures ?? [];

export const testsSummary = (tests: ReadonlyArray<Test>): Status => {
  const count = (status: WorkbenchScenarioRun['status']) =>
    tests.filter(({ run }) => run?.status === status).length;
  if (tests.some(isLive)) {
    const play = lastPlay(tests);
    const done = play.filter(({ endedAt }) => endedAt !== null).length;
    if (play.every(({ status }) => status === 'Waiting'))
      return { tone: 'busy', text: 'Waiting…' };
    return { tone: 'busy', text: `Playing, ${done} of ${play.length} done` };
  }
  const [failed, passed] = [count('Failed'), count('Passed')];
  const rest = tests.length - failed - passed;
  if (rest === tests.length) return { tone: 'idle', text: 'Not played' };
  return {
    tone: failed > 0 ? 'failed' : rest > 0 ? 'idle' : 'ready',
    text: [
      failed > 0 ? `${failed} failed` : null,
      passed > 0 ? `${passed} passed` : null,
      rest > 0 ? `${rest} not played` : null,
    ]
      .filter((part) => part !== null)
      .join(', '),
  };
};
