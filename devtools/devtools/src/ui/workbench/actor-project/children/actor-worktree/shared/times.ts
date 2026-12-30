import type { WorkbenchScenarioRun } from '../../../../replica/index.js';
import { isLive, lastPlay, runStatus } from './tests.js';
import type { Test } from './tests.js';

export interface Span {
  readonly from: number;
  readonly to: number | null;
}

export const spanText = ({ from, to }: Span, now: number) => {
  const seconds = Math.max(1, Math.round(((to ?? now) - from) / 1000));
  return seconds < 60
    ? `${seconds} s`
    : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
};

export const runSpan = ({ run }: Test): Span | null =>
  run === null || run.startedAt === null || run.status === 'Stopped'
    ? null
    : { from: run.startedAt, to: run.endedAt };

export const took = ({
  startedAt,
  endedAt,
}: Pick<WorkbenchScenarioRun, 'startedAt' | 'endedAt'>) =>
  startedAt === null || endedAt === null
    ? null
    : spanText({ from: startedAt, to: endedAt }, endedAt);

export const playSpan = (tests: ReadonlyArray<Test>): Span | null => {
  const together = lastPlay(tests);
  const isPlaying = tests.some(isLive);
  const isWhole =
    together.length === tests.length &&
    together.every(({ status }) => status !== 'Stopped');
  if (!isPlaying && !isWhole) return null;
  const starts = together.flatMap(({ startedAt }) => startedAt ?? []);
  return starts.length === 0
    ? null
    : {
        from: Math.min(...starts),
        to: isPlaying
          ? null
          : Math.max(...together.map(({ endedAt }) => endedAt ?? 0)),
      };
};

export const runTitle = (test: Test) =>
  [runStatus(test).text, test.run?.status === 'Passed' ? took(test.run) : null]
    .filter((part) => part !== null)
    .join(' · ');
