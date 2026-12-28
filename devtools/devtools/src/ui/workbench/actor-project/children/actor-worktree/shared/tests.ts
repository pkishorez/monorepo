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

export const took = ({
  startedAt,
  endedAt,
}: Pick<WorkbenchScenarioRun, 'startedAt' | 'endedAt'>) => {
  if (startedAt === null || endedAt === null) return null;
  const seconds = Math.max(1, Math.round((endedAt - startedAt) / 1000));
  return seconds < 60
    ? `${seconds} s`
    : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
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

export const runTitle = (test: Test) =>
  [runStatus(test).text, test.run?.status === 'Passed' ? took(test.run) : null]
    .filter((part) => part !== null)
    .join(' · ');

export const testsSummary = (tests: ReadonlyArray<Test>): Status => {
  const count = (status: WorkbenchScenarioRun['status']) =>
    tests.filter(({ run }) => run?.status === status).length;
  const [live, ...more] = tests.filter(
    (test) => isLive(test) && test.run?.status !== 'Waiting',
  );
  if (live !== undefined)
    return {
      tone: 'busy',
      text:
        more.length === 0
          ? `Playing ${live.name}…`
          : `Playing ${more.length + 1} together…`,
    };
  if (tests.some(isLive)) return { tone: 'busy', text: 'Waiting…' };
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
